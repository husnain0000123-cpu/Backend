import crypto from 'node:crypto';
import { sendNotification } from 'web-push';
import env from '../config/env.js';
import PushSubscription from '../models/PushSubscription.js';
import User from '../models/User.js';

const MAX_DEVICES = 10;

/**
 * The key pair that proves alerts come from this store. It is derived from JWT_SECRET, so there is no extra
 * secret to set up. If JWT_SECRET changes, browsers get the new key the next time their owner opens the site.
 */
const ecdh = crypto.createECDH('prime256v1');
ecdh.setPrivateKey(Buffer.from(crypto.hkdfSync('sha256', env.jwtSecret, '', 'web push signing key', 32)));
export const serverKey = ecdh.getPublicKey('base64url');
const vapidDetails = {
  subject: env.clientOrigins.find((o) => o.startsWith('https://')) ?? 'mailto:alerts@example.com',
  publicKey: serverKey, privateKey: ecdh.getPrivateKey('base64url').padStart(43, 'A'),
};

/** Replaced in tests, which must not contact the real push services. */
export const transport = { send: (subscription, payload, options) => sendNotification(subscription, payload, options) };

export async function saveSubscription(user, { endpoint, keys }) {
  // A browser belongs to whoever used it last, so the previous person's alerts stop there.
  await PushSubscription.findOneAndUpdate({ endpoint }, { $set: { user: user._id, keys, serverKey } }, { upsert: true });
  const extra = await PushSubscription.find({ user: user._id }).sort('-updatedAt').skip(MAX_DEVICES).select('_id');
  if (extra.length) await PushSubscription.deleteMany({ _id: { $in: extra } });
}
export const removeSubscription = (user, endpoint) => PushSubscription.deleteOne({ user: user._id, endpoint });

async function deliver(filter, message) {
  const devices = await PushSubscription.find({ ...filter, serverKey });
  // High urgency wakes a phone that is asleep. An alert that cannot be delivered within three days is dropped.
  const options = { vapidDetails, TTL: 3 * 86_400, urgency: 'high', timeout: 5000 };
  const results = await Promise.allSettled(devices.map((d) => transport.send({ endpoint: d.endpoint, keys: { p256dh: d.keys.p256dh, auth: d.keys.auth } }, JSON.stringify(message), options)));
  const gone = devices.filter((_, i) => [404, 410].includes(results[i].reason?.statusCode));
  if (gone.length) await PushSubscription.deleteMany({ _id: { $in: gone } });
  results.forEach((r, i) => { if (r.reason && !gone.includes(devices[i])) console.error('An alert was not delivered:', r.reason.statusCode ?? r.reason.message); });
  return results.filter((r) => r.status === 'fulfilled').length;
}

/** Alerts are extras: a failure is logged and never breaks the order that caused it. Returns how many devices were reached. */
async function safely(send) {
  try { return await send(); } catch (error) { console.error('Alerts could not be sent:', error.message); return 0; }
}
export const notifyUser = (userId, message) => safely(async () => ((await User.exists({ _id: userId, isActive: true })) ? deliver({ user: userId }, message) : 0));
export const notifyAdmins = (message) => safely(async () => deliver({ user: { $in: await User.find({ role: 'admin', isActive: true }).distinct('_id') } }, message));

// ---------- what the alerts say ----------
const amount = (order) => `${order.currency} ${(order.total / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const STATUS_TEXT = {
  confirmed: ['Order confirmed', (n) => `Good news, we accepted your order ${n}.`],
  processing: ['Order being prepared', (n) => `We are preparing your order ${n}.`],
  shipped: ['Order on its way', (n) => `Your order ${n} has been shipped.`],
  delivered: ['Order delivered', (n) => `Your order ${n} was delivered. Thank you for shopping with us.`],
  cancelled: ['Order cancelled', (n) => `Your order ${n} was cancelled. Contact us if you have a question.`],
  rejected: ['Order rejected', (n) => `Sorry, we could not accept your order ${n}. Contact us if you have a question.`],
};
const PAYMENT_TEXT = {
  paid: ['Payment received', (n) => `We received your payment for order ${n}.`],
  failed: ['Payment problem', (n) => `The payment for order ${n} did not go through. Please contact us.`],
  refunded: ['Payment refunded', (n) => `Your payment for order ${n} was refunded.`],
};
// Alerts with the same tag replace each other, so a phone shows the latest news of an order once.
const forCustomer = (order, [title, body]) => notifyUser(order.user._id ?? order.user, { title, body: body(order.orderNumber), url: `/account/orders/${order._id}`, tag: `order-${order._id}` });
const forStore = (order, title) => notifyAdmins({ title, body: `${order.orderNumber}, ${amount(order)}`, url: `/admin/orders/${order._id}`, tag: `store-order-${order._id}` });

export const orderPlaced = (order) => Promise.all([
  forCustomer(order, ['Order placed', (n) => `We received your order ${n} for ${amount(order)}. We will confirm it soon.`]),
  forStore(order, 'New order'),
]);
export const orderCancelledByCustomer = (order) => forStore(order, 'Order cancelled by the customer');
/** A new order that the store turns down is reported as rejected. */
export function orderStatusChanged(order) {
  const rejected = order.orderStatus === 'cancelled' && order.statusHistory.at(-2)?.status === 'pending';
  return forCustomer(order, STATUS_TEXT[rejected ? 'rejected' : order.orderStatus]);
}
export const paymentStatusChanged = (order) => PAYMENT_TEXT[order.paymentStatus] && forCustomer(order, PAYMENT_TEXT[order.paymentStatus]);
export const inquiryReceived = (inquiry) => notifyAdmins({ title: inquiry.type === 'quote' ? 'New quote request' : 'New message', body: inquiry.subject, url: '/admin/inquiries', tag: `inquiry-${inquiry._id}` });
