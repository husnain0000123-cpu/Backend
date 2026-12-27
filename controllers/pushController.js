import { notifyUser, removeSubscription, saveSubscription, serverKey } from '../services/pushService.js';

export const getServerKey = (_req, res) => res.json({ key: serverKey });
export async function subscribe(req, res) {
  await saveSubscription(req.user, req.valid.body);
  res.status(201).json({ message: 'Order alerts are on.' });
}
export async function unsubscribe(req, res) {
  await removeSubscription(req.user, req.valid.body.endpoint);
  res.json({ message: 'Order alerts are off.' });
}
export async function sendTest(req, res) {
  const url = req.user.role === 'admin' ? '/admin/orders' : '/account/orders';
  const devices = await notifyUser(req.user._id, { title: 'Order alerts are on', body: 'News about orders will appear here, even when the website is closed.', url, tag: 'test' });
  res.json({ devices });
}
