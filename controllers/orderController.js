import env from '../config/env.js';
import Order from '../models/Order.js';
import StoreSettings from '../models/StoreSettings.js';
import { changeOrderStatus, placeOrder } from '../services/orderService.js';
import { orderCancelledByCustomer, orderPlaced, orderStatusChanged, paymentStatusChanged } from '../services/pushService.js';
import AppError, { notFound } from '../utils/AppError.js';
import { STATUS_TRANSITIONS } from '../utils/constants.js';
import { paginate, searchFilter, startOfDay } from '../utils/helpers.js';

/** Removes internal notes and staff identities from what customers receive. */
const forCustomer = (order) => {
  const { notes, __v, ...rest } = order.toObject();
  return { ...rest, statusHistory: rest.statusHistory.map(({ status, at }) => ({ status, at })), canCancel: order.orderStatus === 'pending' };
};
const bankDetails = async (order) => (order.paymentMethod === 'bank_transfer' && order.paymentStatus === 'pending' && order.orderStatus !== 'cancelled'
  ? (await StoreSettings.current()).bankDetails : undefined);

export async function createOrder(req, res) {
  const { order, payment } = await placeOrder(req.user, req.valid.body);
  await orderPlaced(order); // Awaited, because a serverless host stops working once the reply is sent.
  res.status(201).json({ order: forCustomer(order), payment });
}
export async function myOrders(req, res) {
  const filter = { user: req.user._id };
  const result = await paginate(Order.find(filter).sort('-createdAt'), Order.countDocuments(filter), req.valid.query);
  res.json({ ...result, items: result.items.map(forCustomer) });
}
/** Another customer's order is reported as missing, so order ids cannot be probed. */
export async function getMyOrder(req, res) {
  const order = await Order.findOne({ _id: req.valid.params.id, user: req.user._id });
  if (!order) throw notFound('Order');
  res.json({ order: forCustomer(order), bankDetails: await bankDetails(order) });
}
export async function cancelMyOrder(req, res) {
  const { id } = req.valid.params;
  if (!(await Order.exists({ _id: id, user: req.user._id }))) throw notFound('Order');
  const order = await changeOrderStatus({ orderId: id, status: 'cancelled', note: 'Cancelled by the customer', user: req.user, allowedFrom: ['pending'] });
  await orderCancelledByCustomer(order);
  res.json({ order: forCustomer(order) });
}

// ---------- administration ----------
const RELATIONS = [{ path: 'user', select: 'name email phone isActive' }, { path: 'statusHistory.changedBy', select: 'name role' }, { path: 'notes.author', select: 'name' }];
const forAdmin = async (order) => {
  await order.populate(RELATIONS);
  return { ...order.toJSON(), nextStatuses: STATUS_TRANSITIONS[order.orderStatus] };
};

export async function listOrders(req, res) {
  const { search, status, paymentStatus, paymentMethod, from, to, ...page } = req.valid.query;
  const filter = {
    ...(search && searchFilter(search, ['orderNumber', 'shippingAddress.fullName', 'shippingAddress.email', 'shippingAddress.phone'])),
    ...(status && { orderStatus: status }), ...(paymentStatus && { paymentStatus }), ...(paymentMethod && { paymentMethod }),
    ...((from || to) && { createdAt: { ...(from && { $gte: startOfDay(from, env.storeTimezone) }), ...(to && { $lt: startOfDay(to, env.storeTimezone, 1) }) } }),
  };
  res.json(await paginate(Order.find(filter).select('-notes -statusHistory').sort('-createdAt'), Order.countDocuments(filter), page));
}
export async function getOrder(req, res) {
  const order = await Order.findById(req.valid.params.id);
  if (!order) throw notFound('Order');
  res.json({ order: await forAdmin(order) });
}
export async function updateStatus(req, res) {
  const { status, note } = req.valid.body;
  const order = await changeOrderStatus({ orderId: req.valid.params.id, status, note, user: req.user });
  await orderStatusChanged(order);
  res.json({ order: await forAdmin(order) });
}
export async function updatePayment(req, res) {
  const order = await Order.findById(req.valid.params.id);
  if (!order) throw notFound('Order');
  const { paymentStatus } = req.valid.body;
  if (paymentStatus === 'refunded' && order.paymentStatus !== 'paid') throw new AppError(409, 'Only a paid order can be marked as refunded.');
  if (paymentStatus !== order.paymentStatus) {
    order.notes.push({ text: `Payment status changed from ${order.paymentStatus} to ${paymentStatus}.`, author: req.user._id });
    order.paymentStatus = paymentStatus;
    await order.save();
    await paymentStatusChanged(order);
  }
  res.json({ order: await forAdmin(order) });
}
export async function addNote(req, res) {
  const order = await Order.findByIdAndUpdate(req.valid.params.id, { $push: { notes: { text: req.valid.body.text, author: req.user._id } } }, { returnDocument: 'after' });
  if (!order) throw notFound('Order');
  res.status(201).json({ order: await forAdmin(order) });
}
