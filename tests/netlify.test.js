import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import sharp from 'sharp';

let mongo; let handler; let mongoose; let imageUrl;
const cookies = {}; const context = {};

before(async () => {
  mongo = await MongoMemoryReplSet.create({ binary: { downloadDir: path.join(os.homedir(), '.cache', 'mongodb-binaries') }, replSet: { count: 1, storageEngine: 'wiredTiger' } });
  Object.assign(process.env, { MONGODB_URI: mongo.getUri('netlify_test'), JWT_SECRET: 'j'.repeat(40), CSRF_SECRET: 'c'.repeat(40), AUTH_RATE_LIMIT: '4', STORAGE_DRIVER: 'database', MAX_UPLOAD_MB: '' });
  // NETLIFY_BUNDLE runs the same checks on the bundle made for deployment.
  ({ handler } = await import(process.env.NETLIFY_BUNDLE || '../netlify/functions/api.js'));
  mongoose = (await import('mongoose')).default;
});
after(async () => { await mongoose.disconnect(); await mongo.stop(); });

/** Sends a request in the shape Netlify uses. */
async function call(httpMethod, url, { body, type = 'application/json', headers = {}, ip = '203.0.113.5' } = {}) {
  const raw = Buffer.isBuffer(body) ? body : body && Buffer.from(JSON.stringify(body));
  const result = await handler({
    httpMethod, path: url, queryStringParameters: {}, multiValueQueryStringParameters: {}, isBase64Encoded: Boolean(raw), body: raw ? raw.toString('base64') : null,
    headers: { host: 'shop.test', 'x-nf-client-connection-ip': ip, cookie: Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; '), ...(raw && { 'content-type': type, 'content-length': String(raw.length) }), ...headers },
  }, context);
  const all = { ...result.headers, ...result.multiValueHeaders };
  for (const line of [all['set-cookie'] ?? []].flat()) { const [name, value] = line.split(';')[0].split('='); cookies[name] = value; }
  return { status: result.statusCode, headers: all, setCookie: [all['set-cookie'] ?? []].flat(), raw: Buffer.from(result.body ?? '', result.isBase64Encoded ? 'base64' : 'utf8') };
}
const json = (r) => JSON.parse(r.raw);

test('the function answers, connects and sets a secure sign-in cookie', async () => {
  assert.equal((await call('GET', '/api/health')).status, 200);
  assert.deepEqual(json(await call('GET', '/api/products')).items, []);
  const token = json(await call('GET', '/api/auth/csrf')).csrfToken;
  const created = await call('POST', '/api/auth/register', { headers: { 'x-csrf-token': token }, body: { name: 'Net Tester', email: 'net@store.test', password: 'some-pass-123' } });
  assert.equal(created.status, 201);
  assert.match(created.setCookie.join(), /HttpOnly; Secure/);
  assert.equal(json(await call('GET', '/api/auth/me')).user.email, 'net@store.test');
});

test('an uploaded picture is kept in the database and served from it', async () => {
  await mongoose.connection.collection('users').updateOne({ email: 'net@store.test' }, { $set: { role: 'admin' } });
  const token = json(await call('GET', '/api/auth/csrf')).csrfToken;
  const png = await sharp({ create: { width: 60, height: 40, channels: 3, background: '#1d4ed8' } }).png().toBuffer();
  const form = new Response((() => { const f = new FormData(); f.append('images', new Blob([png], { type: 'image/png' }), 'a.png'); return f; })());
  const upload = await call('POST', '/api/admin/uploads', { headers: { 'x-csrf-token': token }, type: form.headers.get('content-type'), body: Buffer.from(await form.arrayBuffer()) });
  assert.equal(upload.status, 201, upload.raw.toString());
  imageUrl = json(upload).images[0].url;
  const picture = await call('GET', imageUrl);
  assert.equal(picture.status, 200);
  assert.equal([picture.headers['content-type']].flat()[0], 'image/webp');
  assert.equal((await sharp(picture.raw).metadata()).width, 60);
  assert.equal((await call('GET', '/uploads/missing.webp')).status, 404);
});

test('failed sign-ins are counted in the database, per account', async () => {
  const headers = { 'x-csrf-token': json(await call('GET', '/api/auth/csrf')).csrfToken };
  const attempt = async (email, extra) => (await call('POST', '/api/auth/login', { headers: { ...headers, ...extra }, body: { email, password: 'wrong-pass-1' } })).status;
  for (let i = 0; i < 4; i += 1) assert.equal(await attempt('net@store.test'), 401);
  assert.equal(await attempt('net@store.test', { 'x-forwarded-for': '198.51.100.9' }), 429, 'an invented address must not reset the limit');
  assert.equal(await attempt('other@store.test'), 401);
  const keys = await mongoose.connection.collection('ratelimits').find().toArray();
  assert.ok(keys.length >= 2 && !JSON.stringify(keys).includes('net@store.test'));
});
