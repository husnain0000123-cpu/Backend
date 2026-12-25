import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, before, test } from 'node:test';
import sharp from 'sharp';
import { address, createAdmin, createCatalog, createCustomer, PASSWORD, productInput, startApp } from './helpers.js';

let app; let admin; let customer; let catalog; let product;
before(async () => {
  app = await startApp();
  admin = await createAdmin(app);
  catalog = await createCatalog(app);
  customer = await createCustomer(app, 'carol');
});
after(() => app.stop());

test('admin routes reject visitors and customers', async () => {
  const id = '0'.repeat(24);
  const calls = [['GET', '/admin/analytics/overview'], ['GET', '/admin/orders'], ['GET', '/admin/customers'], ['GET', `/admin/customers/${id}`], ['GET', '/admin/settings'], ['PUT', '/admin/settings', {}], ['PUT', `/admin/inventory/${id}`, {}], ['PUT', `/admin/orders/${id}/status`, {}], ['POST', '/admin/uploads', {}],
    ...['products', 'categories', 'brands', 'banners'].flatMap((r) => [['POST', `/${r}`, {}], ['PUT', `/${r}/${id}`, {}], ['DELETE', `/${r}/${id}`]])];
  for (const [method, url, body] of calls) {
    assert.equal((await app.client().request(method, url, body)).status, 401, `${method} ${url} as a visitor`);
    assert.equal((await customer.request(method, url, body)).status, 403, `${method} ${url} as a customer`);
  }
  assert.equal((await app.client().post('/auth/admin/login', { email: 'carol@store.test', password: PASSWORD })).status, 401);
});

test('writes need a CSRF token, and operators and forged tokens are rejected', async () => {
  assert.equal((await admin.request('POST', '/brands', { name: 'X' }, { 'x-csrf-token': 'forged.token' })).body.code, 'CSRF_INVALID');
  assert.equal((await app.client().post('/auth/login', { email: { $gt: '' }, password: { $gt: '' } })).status, 400);
  assert.equal((await app.client().get('/products?search[$ne]=x&brand[$gt]=')).status, 200);
  const c = app.client();
  c.cookies.set('session', 'eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.');
  assert.equal((await c.get('/auth/me')).body.user, null);
});

test('security headers and CORS', async () => {
  const response = await fetch(`${app.base}/api/health`, { headers: { origin: 'https://evil.example' } });
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  assert.equal(response.headers.get('x-powered-by'), null);
});

test('image upload re-encodes images and rejects other files', async () => {
  const send = (data, name, type) => { const f = new FormData(); f.append('images', new Blob([data], { type }), name); return admin.request('POST', '/admin/uploads', f); };
  const png = await sharp({ create: { width: 2400, height: 300, channels: 3, background: 'red' } }).png().toBuffer();
  const { status, body } = await send(png, 'photo.png', 'image/png');
  assert.equal(status, 201);
  assert.match(body.images[0].url, /^\/uploads\/[\w-]+\.webp$/);
  const file = await fetch(app.base + body.images[0].url);
  assert.equal(file.headers.get('content-type'), 'image/webp');
  assert.equal((await sharp(Buffer.from(await file.arrayBuffer())).metadata()).width, 1920);
  assert.equal((await send('<script>alert(1)</script>', 'x.png', 'image/png')).status, 415);
  assert.equal((await send('<svg xmlns="http://www.w3.org/2000/svg"/>', 'x.svg', 'image/svg+xml')).status, 415);
  assert.equal((await send(Buffer.alloc(6 * 1024 * 1024), 'big.png', 'image/png')).status, 400);
});

test('product create, validate, edit and delete, including its image files', async () => {
  const form = new FormData();
  form.append('images', new Blob([await sharp({ create: { width: 50, height: 50, channels: 3, background: 'blue' } }).png().toBuffer()], { type: 'image/png' }), 'a.png');
  const [{ url }] = (await admin.request('POST', '/admin/uploads', form)).body.images;
  assert.equal((await admin.post('/products', productInput(catalog, { discountPrice: 100000 }))).body.errors.discountPrice !== undefined, true);
  assert.equal((await admin.post('/products', productInput(catalog, { price: 10.5 }))).status, 400);
  assert.equal((await admin.post('/products', productInput(catalog, { images: [{ url: 'javascript:alert(1)' }] }))).status, 400);
  product = (await admin.post('/products', productInput(catalog, { images: [{ url }] }))).body.product;
  assert.equal(product.slug, 'acme-copier-100');
  assert.equal(product.effectivePrice, 90000);
  assert.equal((await admin.post('/products', productInput(catalog))).status, 409, 'duplicate SKU');
  const edited = await admin.put(`/products/${product._id}`, productInput(catalog, { name: 'Acme Copier 200', discountPrice: null, stock: undefined, images: [{ url }] }));
  assert.deepEqual([edited.body.product.slug, edited.body.product.effectivePrice, edited.body.product.stock], ['acme-copier-200', 100000, 5]);
  await admin.put(`/products/${product._id}`, productInput(catalog, { name: 'Acme Copier 200', stock: 8, images: [{ url }] }));
  assert.equal((await admin.get(`/admin/inventory/logs?product=${product._id}`)).body.items[0].change, 3);
  await admin.patch(`/admin/products/${product._id}/status`, { isActive: false });
  assert.equal((await customer.get(`/products/${product._id}`)).status, 404, 'inactive products are hidden');
  assert.equal(fs.readdirSync(app.uploadDir).includes(url.split('/').pop()), true);
  assert.equal((await admin.delete(`/products/${product._id}`)).status, 200);
  assert.equal(fs.readdirSync(app.uploadDir).includes(url.split('/').pop()), false);
  assert.equal((await admin.get(`/admin/products/${product._id}`)).status, 404);
});

test('categories in use are protected until products are moved', async () => {
  product = (await admin.post('/products', productInput(catalog))).body.product;
  const created = (await admin.post('/categories', { name: 'New Category', group: 'printers', specTemplate: ['Speed'] })).body.category;
  assert.equal(created.slug, 'new-category');
  assert.equal((await admin.put(`/categories/${created._id}`, { name: 'Renamed', group: 'printers' })).body.category.slug, 'renamed');
  assert.equal((await admin.delete(`/categories/${catalog.category._id}`)).body.code, 'CATEGORY_IN_USE');
  assert.equal((await admin.delete(`/categories/${catalog.category._id}?reassignTo=${created._id}`)).status, 200);
  assert.equal((await admin.get(`/admin/products/${product._id}`)).body.product.category, created._id);
  catalog.category = created;
});

test('brands: create, protect and delete', async () => {
  const { brand } = (await admin.post('/brands', { name: 'Zeta' })).body;
  assert.equal((await admin.post('/brands', { name: 'Zeta' })).status, 409);
  assert.equal((await admin.delete(`/brands/${catalog.brand._id}`)).body.code, 'BRAND_IN_USE');
  assert.equal((await admin.delete(`/brands/${brand._id}`)).status, 200);
});

test('banners follow schedule, status and order', async () => {
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString();
  const banner = (title, extra) => admin.post('/banners', { title, image: '/uploads/b.webp', ...extra });
  const second = (await banner('second', { displayOrder: 2, startDate: day(-1), endDate: day(1) })).body.banner;
  await banner('first', { displayOrder: 1 });
  await banner('future', { startDate: day(1) });
  await banner('expired', { endDate: day(-1) });
  await banner('off', { isActive: false });
  const live = async () => (await customer.get('/banners')).body.items.map((b) => b.title);
  assert.deepEqual(await live(), ['first', 'second']);
  assert.equal((await banner('bad', { buttonText: 'Go', buttonLink: 'javascript:alert(1)' })).status, 400);
  assert.equal((await banner('bad', { buttonText: 'Go', buttonLink: '//evil.example' })).status, 400);
  assert.equal((await banner('bad', { startDate: day(2), endDate: day(1) })).status, 400);
  await admin.patch(`/admin/banners/${second._id}/status`, { isActive: false });
  assert.deepEqual(await live(), ['first']);
  assert.equal((await admin.delete(`/banners/${second._id}`)).status, 200);
});

test('inventory adjustments are atomic and logged', async () => {
  const url = `/admin/inventory/${product._id}`;
  assert.equal((await admin.put(url, { mode: 'adjust', quantity: -2, reason: 'Damaged' })).body.product.stock, 3);
  assert.equal((await admin.put(url, { mode: 'adjust', quantity: -10, reason: 'Too many' })).status, 409);
  assert.equal((await admin.put(url, { mode: 'set', quantity: 4, reason: 'Count' })).body.product.stock, 4);
  assert.equal((await admin.get('/admin/inventory?status=low_stock')).body.total, 1);
  const { items } = (await admin.get('/admin/inventory/logs')).body;
  assert.deepEqual(items.slice(0, 2).map((l) => [l.change, l.reason]), [[1, 'Count'], [-2, 'Damaged']]);
});

test('orders: search, status rules, cancellation and payments drive analytics', async () => {
  const buy = async (quantity) => {
    const { cart } = (await customer.post('/cart/items', { product: product._id, quantity })).body;
    return (await customer.post('/orders', { shippingAddress: address, paymentMethod: 'bank_transfer', expectedTotal: cart.total })).body.order;
  };
  const kept = await buy(1);
  const cancelled = await buy(2);
  assert.equal((await admin.get(`/admin/orders?search=${kept.orderNumber}`)).body.total, 1);
  assert.equal((await admin.get('/admin/orders?status=shipped')).body.total, 0);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());
  assert.equal((await admin.get(`/admin/orders?from=${today}&to=${today}`)).body.total, 2);
  assert.equal((await admin.put(`/admin/orders/${kept._id}/status`, { status: 'delivered' })).status, 409, 'steps cannot be skipped');
  const result = (await admin.put(`/admin/orders/${cancelled._id}/status`, { status: 'cancelled', note: 'Customer called' })).body.order;
  assert.deepEqual(result.statusHistory.map((h) => h.status), ['pending', 'cancelled']);
  assert.deepEqual(result.nextStatuses, []);
  assert.equal((await admin.get(`/admin/products/${product._id}`)).body.product.stock, 3);
  assert.equal((await admin.put(`/admin/orders/${kept._id}/payment`, { paymentStatus: 'refunded' })).status, 409);
  await admin.put(`/admin/orders/${kept._id}/payment`, { paymentStatus: 'paid' });
  const o = (await admin.get('/admin/analytics/overview')).body;
  assert.deepEqual([o.totalRevenue, o.totalOrders, o.pendingOrders, o.totalProducts, o.totalCustomers, o.lowStock], [90000, 2, 1, 1, 1, 1]);
  const s = (await admin.get('/admin/analytics/sales?days=7')).body;
  assert.equal(s.daily.length, 7);
  assert.equal(s.daily.at(-1).amount, 90000);
  assert.equal(s.monthly.at(-1).amount, 90000);
  const p = (await admin.get('/admin/analytics/products')).body;
  assert.equal(p.bestSellers[0].units, 1);
  assert.deepEqual(p.byCategory.map((c) => [c._id, c.units]), [['Renamed', 1]]);
});

test('customers: no password data, deactivation ends the session', async () => {
  const list = (await admin.get('/admin/customers?search=carol')).body;
  assert.deepEqual([list.total, list.items[0].orderCount, list.items[0].totalSpent], [1, 2, 90000]);
  const detail = await admin.get(`/admin/customers/${customer.user._id}`);
  assert.equal(detail.body.orders.length, 2);
  assert.equal(/passwordHash|tokenVersion|\$2[aby]\$/.test(JSON.stringify([list, detail.body])), false);
  await admin.patch(`/admin/customers/${customer.user._id}/status`, { isActive: false });
  assert.equal((await customer.get('/orders/my-orders')).status, 401);
  assert.equal((await app.client().post('/auth/login', { email: 'carol@store.test', password: PASSWORD })).status, 403);
  await admin.patch(`/admin/customers/${customer.user._id}/status`, { isActive: true });
  assert.equal((await app.client().post('/auth/login', { email: 'carol@store.test', password: PASSWORD })).status, 200);
});

test('settings: validated, public view hides bank details', async () => {
  assert.equal((await admin.put('/admin/settings', { storeName: 'My Store', ownerName: 'A. Owner', bankDetails: 'IBAN 1', currency: 'usd' })).body.settings.currency, 'USD');
  assert.equal((await admin.put('/admin/settings', { currency: 'ZZZ' })).status, 400);
  assert.equal((await admin.put('/admin/settings', { socialLinks: { facebook: 'javascript:alert(1)', instagram: '', linkedin: '', youtube: '', x: '' } })).status, 400);
  const { settings } = (await app.client().get('/settings')).body;
  assert.equal(settings.storeName, 'My Store');
  assert.equal(settings.ownerName, 'A. Owner');
  assert.equal('bankDetails' in settings, false);
});

test('repeated failed sign-ins are blocked', async () => {
  const c = app.client();
  let last;
  for (let i = 0; i < 10; i += 1) last = await c.post('/auth/login', { email: 'admin@store.test', password: 'wrong-password-1' });
  assert.equal(last.status, 429);
});
