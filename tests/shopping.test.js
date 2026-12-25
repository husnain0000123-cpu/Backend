import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { address, createAdmin, createCatalog, createCustomer, PASSWORD, productInput, startApp } from './helpers.js';

let app; let admin; let alice; let bob; let catalog; let copier; let toner;
const stockOf = async (p) => (await app.models.Product.findById(p._id)).stock;
const order = (extra = {}) => ({ shippingAddress: address, paymentMethod: 'cod', ...extra });

before(async () => {
  app = await startApp();
  admin = await createAdmin(app);
  catalog = await createCatalog(app);
  await app.models.StoreSettings.create({ shippingFlatRate: 5000, freeShippingThreshold: 500000, bankDetails: 'Account 123' });
  copier = (await admin.post('/products', productInput(catalog))).body.product;
  toner = (await admin.post('/products', productInput({ ...catalog, category: catalog.supplies }, { name: 'Acme Toner', sku: 'AC-T', modelNumber: 'T1', price: 3000, discountPrice: null, stock: 1, condition: 'refurbished' }))).body.product;
  alice = await createCustomer(app, 'alice');
  bob = await createCustomer(app, 'bob');
});
after(() => app.stop());

test('registration, duplicate email, login, wrong password and logout', async () => {
  assert.equal(alice.user.role, 'customer');
  assert.equal(JSON.stringify(alice.user).includes('assword'), false);
  assert.equal((await app.client().post('/auth/register', { name: 'x', email: 'ALICE@store.test', password: PASSWORD })).status, 409);
  const c = app.client();
  assert.equal((await c.post('/auth/login', { email: 'alice@store.test', password: 'wrong-password-1' })).status, 401);
  assert.equal((await c.post('/auth/login', { email: 'alice@store.test', password: PASSWORD })).status, 200);
  assert.equal((await c.get('/auth/me')).body.user.email, 'alice@store.test');
  await c.post('/auth/logout');
  assert.equal((await c.get('/auth/me')).body.user, null);
});

test('registration cannot grant the admin role', async () => {
  const c = app.client();
  const { body } = await c.post('/auth/register', { name: 'm', email: 'mallory@store.test', password: PASSWORD, role: 'admin' });
  assert.equal(body.user.role, 'customer');
});

test('search and filters', async () => {
  const names = async (query) => (await alice.get(`/products?${query}`)).body.items.map((p) => p.name);
  assert.deepEqual(await names('search=copier'), ['Acme Copier 100']);
  assert.deepEqual(await names('search=T1'), ['Acme Toner']);
  assert.equal((await names('search=acme')).length, 2);
  assert.deepEqual(await names('group=supplies'), ['Acme Toner']);
  assert.deepEqual(await names('category=copiers'), ['Acme Copier 100']);
  assert.deepEqual(await names('condition=refurbished'), ['Acme Toner']);
  assert.deepEqual(await names('minPrice=80000&maxPrice=95000'), ['Acme Copier 100']);
  assert.deepEqual(await names('onSale=true'), ['Acme Copier 100']);
  assert.deepEqual(await names('sort=price_asc'), ['Acme Toner', 'Acme Copier 100']);
  assert.deepEqual(await names('brand=unknown'), []);
  assert.deepEqual(await names('search=.*'), []);
  assert.equal((await alice.get('/products?limit=1&page=2')).body.pages, 2);
});

test('guest cart is priced by the server and merged after sign-in', async () => {
  const guest = app.client();
  const lines = { items: [{ product: copier._id, quantity: 2 }] };
  const { cart } = (await guest.post('/cart/preview', lines)).body;
  assert.deepEqual([cart.subtotal, cart.discount, cart.shippingCost, cart.total], [200000, 20000, 5000, 185000]);
  assert.equal((await guest.get('/cart')).status, 401);
  await alice.post('/cart/items', { product: copier._id, quantity: 1 });
  assert.equal((await alice.post('/cart/merge', lines)).body.cart.items[0].quantity, 3);
  assert.equal((await alice.post('/cart/merge', { items: [{ product: copier._id, quantity: 50 }] })).body.cart.items[0].quantity, 5, 'capped at stock');
});

test('cart quantity updates respect stock', async () => {
  assert.equal((await alice.put(`/cart/items/${copier._id}`, { quantity: 6 })).status, 409);
  assert.equal((await alice.put(`/cart/items/${copier._id}`, { quantity: 0 })).status, 400);
  assert.equal((await alice.put(`/cart/items/${copier._id}`, { quantity: 2 })).body.cart.itemCount, 2);
});

let placed;
test('checkout ignores client prices, reserves stock and empties the cart', async () => {
  assert.equal((await alice.post('/orders', order({ expectedTotal: 1 }))).body.code, 'TOTAL_CHANGED');
  assert.equal(await stockOf(copier), 5, 'a rejected order leaves stock alone');
  assert.equal((await alice.get('/cart')).body.cart.itemCount, 2, 'a rejected order keeps the cart');
  const { status, body } = await alice.post('/orders', order({ expectedTotal: 185000, total: 1, items: [{ product: copier._id, unitPrice: 1 }], paymentStatus: 'paid' }));
  assert.equal(status, 201);
  placed = body.order;
  assert.match(placed.orderNumber, /^ORD-\d{6}-[A-Z2-9]{6}$/);
  assert.equal(placed.total, 185000);
  assert.equal(placed.paymentStatus, 'pending');
  assert.equal(await stockOf(copier), 3);
  assert.equal((await alice.get('/cart')).body.cart.itemCount, 0);
  const log = await app.models.InventoryLog.findOne({ order: placed._id });
  assert.deepEqual([log.type, log.change, log.previousStock, log.newStock], ['sale', -2, 5, 3]);
  assert.equal((await alice.post('/orders', order({ expectedTotal: 0 }))).body.code, 'CART_EMPTY');
});

test('two customers cannot both buy the last unit', async () => {
  await alice.post('/cart/items', { product: toner._id, quantity: 1 });
  await bob.post('/cart/items', { product: toner._id, quantity: 1 });
  const results = await Promise.all([alice, bob].map((c) => c.post('/orders', order({ expectedTotal: 8000, paymentMethod: 'bank_transfer' }))));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  assert.equal(await stockOf(toner), 0);
  assert.equal(await app.models.Order.countDocuments({ 'items.product': toner._id }), 1);
});

test('double submission creates one order', async () => {
  await app.models.Cart.updateOne({ user: bob.user._id }, { items: [{ product: copier._id, quantity: 1 }] });
  const results = await Promise.all([1, 2].map(() => bob.post('/orders', order({ expectedTotal: 95000 }))));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 400]);
  assert.equal(await stockOf(copier), 2);
});

test('customers see only their own orders and no internal notes', async () => {
  await admin.post(`/admin/orders/${placed._id}/notes`, { text: 'secret note' });
  const own = await alice.get(`/orders/${placed._id}`);
  assert.equal(own.status, 200);
  assert.equal(JSON.stringify(own.body).includes('secret note'), false);
  assert.equal((await bob.get(`/orders/${placed._id}`)).status, 404);
  assert.equal((await bob.post(`/orders/${placed._id}/cancel`)).status, 404);
  assert.equal((await app.client().get(`/orders/${placed._id}`)).status, 401);
  assert.ok((await bob.get('/orders/my-orders')).body.items.every((o) => o.user === bob.user._id));
});

test('reviews need a delivered purchase and approval', async () => {
  const review = { rating: 4, title: 'Good', comment: 'Works well' };
  assert.equal((await alice.post(`/products/${copier._id}/reviews`, review)).status, 403);
  for (const status of ['confirmed', 'processing', 'shipped', 'delivered']) assert.equal((await admin.put(`/admin/orders/${placed._id}/status`, { status })).status, 200);
  assert.equal((await alice.get(`/orders/${placed._id}`)).body.order.paymentStatus, 'paid', 'cash is collected on delivery');
  assert.equal((await alice.post(`/products/${copier._id}/reviews`, review)).status, 201);
  assert.equal((await alice.post(`/products/${copier._id}/reviews`, review)).status, 409);
  assert.equal((await bob.get(`/products/${copier._id}/reviews`)).body.total, 0);
  const pending = (await admin.get('/admin/reviews?status=pending')).body.items[0];
  await admin.patch(`/admin/reviews/${pending._id}/status`, { status: 'approved' });
  assert.equal((await bob.get(`/products/${copier._id}/reviews`)).body.total, 1);
  assert.equal((await bob.get(`/products/${copier._id}`)).body.product.ratingAverage, 4);
  await admin.delete(`/admin/reviews/${pending._id}`);
  assert.equal((await bob.get(`/products/${copier._id}`)).body.product.ratingCount, 0);
});

test('customer cancels a pending order once and stock returns', async () => {
  const mine = (await bob.get('/orders/my-orders')).body.items.find((o) => o.items[0].product === copier._id);
  const results = await Promise.all([1, 2].map(() => bob.post(`/orders/${mine._id}/cancel`)));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(await stockOf(copier), 3);
  assert.equal((await app.models.Product.findById(copier._id)).soldCount, 2);
  assert.equal((await alice.post(`/orders/${placed._id}/cancel`)).status, 409, 'delivered orders cannot be cancelled');
});

test('wishlist and addresses belong to their owner', async () => {
  assert.equal((await alice.post(`/account/wishlist/${copier._id}`)).body.items.length, 1);
  assert.equal((await bob.get('/account/wishlist')).body.items.length, 0);
  assert.equal((await alice.delete(`/account/wishlist/${copier._id}`)).body.items.length, 0);
  const { email, ...home } = address;
  const first = (await alice.post('/account/addresses', home)).body.items[0];
  assert.equal(first.isDefault, true);
  assert.equal((await alice.post('/account/addresses', { ...home, isDefault: true })).body.items.filter((a) => a.isDefault).length, 1);
  assert.equal((await bob.put(`/account/addresses/${first._id}`, home)).status, 404);
  assert.equal((await bob.delete(`/account/addresses/${first._id}`)).status, 404);
});

test('changing the password signs out other devices', async () => {
  const other = app.client();
  await other.post('/auth/login', { email: 'bob@store.test', password: PASSWORD });
  assert.equal((await bob.put('/auth/password', { currentPassword: 'nope', newPassword: 'another-pass-2' })).status, 400);
  assert.equal((await bob.put('/auth/password', { currentPassword: PASSWORD, newPassword: 'another-pass-2' })).status, 200);
  assert.equal((await other.get('/auth/me')).body.user, null);
  assert.equal((await bob.get('/auth/me')).body.user.name, 'bob');
});

test('changing the sign-in email needs the password and a free address', async () => {
  const eve = app.client();
  for (const name of ['eve', 'frank']) await (name === 'eve' ? eve : app.client()).post('/auth/register', { name, email: `${name}@store.test`, password: PASSWORD });
  assert.equal((await app.client().put('/auth/email', { email: 'x@store.test', currentPassword: PASSWORD })).status, 401);
  assert.equal((await eve.put('/auth/email', { email: 'eve2@store.test', currentPassword: 'wrong-pass-1' })).status, 400);
  assert.equal((await eve.put('/auth/email', { email: 'Frank@store.test', currentPassword: PASSWORD })).status, 409);
  const changed = await eve.put('/auth/email', { email: 'eve2@store.test', currentPassword: PASSWORD, role: 'admin' });
  assert.equal(changed.body.user.email, 'eve2@store.test');
  assert.equal(changed.body.user.role, 'customer');
  assert.equal((await app.client().post('/auth/login', { email: 'eve@store.test', password: PASSWORD })).status, 401);
  assert.equal((await app.client().post('/auth/login', { email: 'eve2@store.test', password: PASSWORD })).status, 200);
});

test('quotation and contact requests reach the admin', async () => {
  assert.equal((await app.client().post('/inquiries/quote', { name: 'Q', email: 'q@x.test', phone: '+92 300 1234567', product: copier._id, quantity: 3 })).status, 201);
  assert.equal((await app.client().post('/inquiries/contact', { name: 'C', email: 'bad', subject: 's', message: 'm' })).status, 400);
  const { items } = (await admin.get('/admin/inquiries?type=quote')).body;
  assert.equal(items[0].productName, copier.name);
  assert.equal((await admin.patch(`/admin/inquiries/${items[0]._id}`, { status: 'closed' })).body.inquiry.status, 'closed');
});
