import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MongoMemoryReplSet, MongoMemoryServer } from 'mongodb-memory-server';

/** Starts the real app on a private in-memory database, so tests never touch your data. TEST_STANDALONE=true uses one without transactions. */
export async function startApp() {
  const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'store-uploads-'));
  const binary = { downloadDir: path.join(os.homedir(), '.cache', 'mongodb-binaries') };
  const mongo = process.env.TEST_STANDALONE === 'true'
    ? await MongoMemoryServer.create({ binary })
    : await MongoMemoryReplSet.create({ binary, replSet: { count: 1, storageEngine: 'wiredTiger' } });
  Object.assign(process.env, {
    NODE_ENV: 'test', MONGODB_URI: mongo.getUri('store_test'), JWT_SECRET: 'j'.repeat(40), CSRF_SECRET: 'c'.repeat(40),
    AUTH_RATE_LIMIT: '8', STORAGE_DRIVER: 'local', UPLOAD_DIR: uploadDir, CLIENT_ORIGIN: 'http://localhost:5173',
  });
  const { connectDB, disconnectDB } = await import('../config/db.js');
  const { default: app } = await import('../app.js');
  await connectDB(process.env.MONGODB_URI);
  const mongoose = (await import('mongoose')).default;
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base, uploadDir, models: mongoose.models, client: () => new Client(base),
    stop: async () => {
      server.closeAllConnections();
      await new Promise((r) => { server.close(r); });
      await disconnectDB();
      await mongo.stop();
      fs.rmSync(uploadDir, { recursive: true, force: true });
    },
  };
}

/** A minimal browser: keeps cookies and sends the CSRF token. */
class Client {
  constructor(base) { this.base = base; this.cookies = new Map(); }

  async request(method, url, body, headers = {}) {
    const isForm = body instanceof FormData;
    if (method !== 'GET' && !this.csrf && headers['x-csrf-token'] === undefined) this.csrf = (await this.request('GET', '/auth/csrf')).body.csrfToken;
    const response = await fetch(`${this.base}/api${url}`, {
      method, body: isForm ? body : body && JSON.stringify(body),
      headers: { cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '), ...(body && !isForm && { 'content-type': 'application/json' }), ...(this.csrf && { 'x-csrf-token': this.csrf }), ...headers },
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [name, value] = cookie.split(';')[0].split('=');
      if (value) this.cookies.set(name, value); else this.cookies.delete(name);
    }
    return { status: response.status, body: await response.json(), headers: response.headers };
  }

  get(url) { return this.request('GET', url); }
  post(url, body = {}) { return this.request('POST', url, body); }
  put(url, body) { return this.request('PUT', url, body); }
  patch(url, body) { return this.request('PATCH', url, body); }
  delete(url) { return this.request('DELETE', url); }
}

export const PASSWORD = 'test-password-1';
export async function createAdmin({ models, client }) {
  await models.User.create({ name: 'Admin', email: 'admin@store.test', role: 'admin', passwordHash: await models.User.hashPassword(PASSWORD) });
  const admin = client();
  await admin.post('/auth/admin/login', { email: 'admin@store.test', password: PASSWORD });
  return admin;
}
export async function createCustomer({ client }, name) {
  const customer = client();
  const { body } = await customer.post('/auth/register', { name, email: `${name}@store.test`, password: PASSWORD });
  customer.user = body.user;
  return customer;
}
export async function createCatalog({ models }) {
  const brand = await models.Brand.create({ name: 'Acme', slug: 'acme' });
  const category = await models.Category.create({ name: 'Copiers', slug: 'copiers', group: 'photocopiers' });
  const supplies = await models.Category.create({ name: 'Toner', slug: 'toner', group: 'supplies' });
  return { brand, category, supplies };
}
export const productInput = ({ brand, category }, overrides = {}) => ({
  name: 'Acme Copier 100', sku: 'AC-100', modelNumber: 'C100', brand: String(brand._id), category: String(category._id), images: [{ url: '/uploads/a.webp', alt: '' }],
  price: 100000, discountPrice: 90000, stock: 5, condition: 'new', specifications: [{ label: 'Speed', value: '30 ppm' }], isActive: true, isFeatured: false, ...overrides,
});
export const address = { fullName: 'Test Buyer', email: 'buyer@store.test', phone: '+92 300 1234567', address: '1 Test Street', city: 'Lahore', postalCode: '54000' };
