import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { address, createAdmin, createCatalog, createCustomer, productInput, startApp } from './helpers.js';

let app; let admin; let alice; let bob; let product; let transport;
let sent = [];
const device = (name) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${name}`, keys: { p256dh: 'p'.repeat(87), auth: 'a'.repeat(22) } });
const titles = (name) => sent.filter((s) => s.endpoint.endsWith(`/${name}`)).map((s) => s.title);
const placeOrder = async (customer) => {
  const { body } = await customer.post('/cart/items', { product: product._id, quantity: 1 });
  const placed = await customer.post('/orders', { shippingAddress: address, paymentMethod: 'cod', expectedTotal: (body.cart ?? body).total });
  assert.equal(placed.status, 201);
  return placed.body.order;
};

before(async () => {
  app = await startApp();
  ({ transport } = await import('../services/pushService.js'));
  transport.send = async (subscription, payload, options) => {
    if (subscription.endpoint.endsWith('/gone')) throw Object.assign(new Error('Gone'), { statusCode: 410 });
    if (subscription.endpoint.endsWith('/broken')) throw new Error('No connection');
    sent.push({ endpoint: subscription.endpoint, options, ...JSON.parse(payload) });
  };
  admin = await createAdmin(app);
  const catalog = await createCatalog(app);
  product = (await admin.post('/products', productInput(catalog, { stock: 50 }))).body.product;
  alice = await createCustomer(app, 'alice');
  bob = await createCustomer(app, 'bob');
  await admin.post('/push/subscribe', device('shop'));
  await alice.post('/push/subscribe', device('alice'));
  await bob.post('/push/subscribe', device('bob'));
});
beforeEach(() => { sent = []; });
after(() => app.stop());

test('only signed-in users with a real push address can subscribe', async () => {
  assert.equal((await app.client().post('/push/subscribe', device('x'))).status, 401);
  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://localhost/x', 'https://169.254.169.254/x', 'https://fcm.googleapis.com.evil.test/x', 'https://fcm.googleapis.com:8443/x', 'not a url']) {
    assert.equal((await alice.post('/push/subscribe', { ...device('x'), endpoint })).status, 400, endpoint);
  }
  assert.match((await app.client().get('/push/key')).body.key, /^[\w-]{87}$/);
});

test('a new order alerts its customer and the store, nobody else', async () => {
  const order = await placeOrder(alice);
  assert.deepEqual(titles('alice'), ['Order placed']);
  assert.deepEqual(titles('shop'), ['New order']);
  assert.deepEqual(titles('bob'), []);
  const [first] = sent.filter((s) => s.endpoint.endsWith('/alice'));
  assert.ok(first.body.includes(order.orderNumber));
  assert.equal(first.url, `/account/orders/${order._id}`);
  assert.equal(first.options.urgency, 'high');
});

test('every status and payment change reaches the customer', async () => {
  const order = await placeOrder(alice);
  sent = [];
  for (const status of ['confirmed', 'processing', 'shipped', 'delivered']) assert.equal((await admin.put(`/admin/orders/${order._id}/status`, { status })).status, 200);
  assert.deepEqual(titles('alice'), ['Order confirmed', 'Order being prepared', 'Order on its way', 'Order delivered']);
  sent = [];
  const refund = await admin.put(`/admin/orders/${order._id}/payment`, { paymentStatus: 'refunded' });
  assert.equal(refund.status, 200);
  assert.deepEqual(titles('alice'), ['Payment refunded']);
});

test('a new order the store turns down is rejected, a confirmed one is cancelled', async () => {
  const first = await placeOrder(alice);
  const second = await placeOrder(alice);
  sent = [];
  await admin.put(`/admin/orders/${first._id}/status`, { status: 'cancelled' });
  await admin.put(`/admin/orders/${second._id}/status`, { status: 'confirmed' });
  await admin.put(`/admin/orders/${second._id}/status`, { status: 'cancelled' });
  assert.deepEqual(titles('alice'), ['Order rejected', 'Order confirmed', 'Order cancelled']);
});

test('a customer who cancels alerts the store, and messages do too', async () => {
  const order = await placeOrder(bob);
  sent = [];
  await bob.post(`/orders/${order._id}/cancel`);
  await app.client().post('/inquiries/contact', { name: 'V', email: 'v@store.test', subject: 'Hello', message: 'Hi' });
  assert.deepEqual(titles('shop'), ['Order cancelled by the customer', 'New message']);
  assert.deepEqual(titles('bob'), []);
});

test('a shared device follows the last user, and turning alerts off works', async () => {
  await bob.post('/push/subscribe', device('shared'));
  await alice.post('/push/subscribe', device('shared'));
  await bob.post('/push/unsubscribe', { endpoint: device('shared').endpoint });
  await placeOrder(bob);
  assert.deepEqual(titles('shared'), []);
  await placeOrder(alice);
  assert.deepEqual(titles('shared'), ['Order placed']);
  await alice.post('/push/unsubscribe', { endpoint: device('shared').endpoint });
  sent = [];
  assert.equal((await alice.post('/push/test')).body.devices, 1);
  assert.deepEqual(titles('shared'), []);
});

test('failed alerts never break an order, and dead devices are forgotten', async () => {
  await alice.post('/push/subscribe', device('gone'));
  await alice.post('/push/subscribe', device('broken'));
  await placeOrder(alice);
  assert.deepEqual(titles('alice'), ['Order placed']);
  assert.equal(await app.models.PushSubscription.countDocuments({ endpoint: device('gone').endpoint }), 0);
  assert.equal(await app.models.PushSubscription.countDocuments({ endpoint: device('broken').endpoint }), 1);
});

test('a deactivated customer gets no alerts', async () => {
  const order = await placeOrder(bob);
  await app.models.User.updateOne({ _id: bob.user._id ?? bob.user.id }, { isActive: false });
  sent = [];
  await admin.put(`/admin/orders/${order._id}/status`, { status: 'confirmed' });
  assert.deepEqual(sent, []);
});
