import mongoose from 'mongoose';
import Address from '../models/Address.js';
import InventoryLog from '../models/InventoryLog.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import * as analytics from '../services/analyticsService.js';
import { adjustStock } from '../services/inventoryService.js';
import { storeImage } from '../services/storageService.js';
import AppError, { notFound } from '../utils/AppError.js';
import { paginate, searchFilter } from '../utils/helpers.js';

export const overview = async (_req, res) => res.json(await analytics.overview());
export const sales = async (req, res) => res.json(await analytics.sales(req.valid.query.days));
export const productStats = async (_req, res) => res.json(await analytics.productStats());

export async function upload(req, res) {
  if (!req.files?.length) throw new AppError(400, 'Choose at least one image.');
  const images = [];
  for (const file of req.files) images.push({ url: await storeImage(file.buffer) });
  res.status(201).json({ images });
}

// ---------- customers ----------
/** Spend counts paid orders that were not cancelled, the same definition as total revenue. */
const orderTotals = (match) => Order.aggregate([
  { $match: match },
  { $group: { _id: '$user', orders: { $sum: 1 }, spent: { $sum: { $cond: [{ $and: [{ $eq: ['$paymentStatus', 'paid'] }, { $ne: ['$orderStatus', 'cancelled'] }] }, '$total', 0] } } } },
]);
export async function listCustomers(req, res) {
  const { search, status, ...page } = req.valid.query;
  const filter = { role: 'customer', ...(search && searchFilter(search, ['name', 'email', 'phone'])), ...(status && { isActive: status === 'active' }) };
  const result = await paginate(User.find(filter).sort('-createdAt'), User.countDocuments(filter), page);
  const totals = new Map((await orderTotals({ user: { $in: result.items.map((u) => u._id) } })).map((t) => [String(t._id), t]));
  res.json({ ...result, items: result.items.map((u) => ({ ...u.toJSON(), orderCount: totals.get(u.id)?.orders ?? 0, totalSpent: totals.get(u.id)?.spent ?? 0 })) });
}
export async function getCustomer(req, res) {
  const { id } = req.valid.params;
  const customer = await User.findOne({ _id: id, role: 'customer' });
  if (!customer) throw notFound('Customer');
  const [orders, addresses, [totals]] = await Promise.all([
    Order.find({ user: id }).sort('-createdAt').limit(100).select('orderNumber total orderStatus paymentStatus createdAt items.quantity'),
    Address.find({ user: id }).sort('-isDefault'), orderTotals({ user: new mongoose.Types.ObjectId(id) }),
  ]);
  res.json({ customer: { ...customer.toJSON(), orderCount: totals?.orders ?? 0, totalSpent: totals?.spent ?? 0 }, orders, addresses });
}
export async function setCustomerStatus(req, res) {
  const { isActive } = req.valid.body;
  const customer = await User.findOneAndUpdate({ _id: req.valid.params.id, role: 'customer' }, { isActive, ...(!isActive && { $inc: { tokenVersion: 1 } }) }, { returnDocument: 'after' });
  if (!customer) throw notFound('Customer');
  res.json({ customer });
}

// ---------- inventory ----------
export async function listInventory(req, res) {
  const { search, status, ...page } = req.valid.query;
  const byStatus = { in_stock: { stock: { $gt: 0 } }, low_stock: analytics.LOW_STOCK, out_of_stock: { stock: 0 } };
  const filter = { ...(search && searchFilter(search, ['name', 'sku', 'modelNumber'])), ...byStatus[status] };
  const [result, lowStock, outOfStock] = await Promise.all([
    paginate(Product.find(filter).sort('stock name').select('name sku modelNumber images stock lowStockThreshold isActive soldCount'), Product.countDocuments(filter), page),
    Product.countDocuments(analytics.LOW_STOCK), Product.countDocuments({ stock: 0 }),
  ]);
  res.json({ ...result, lowStock, outOfStock });
}
export async function updateInventory(req, res) {
  res.json({ product: await adjustStock({ productId: req.valid.params.productId, ...req.valid.body, user: req.user._id }) });
}
export async function listInventoryLogs(req, res) {
  const { product, type, ...page } = req.valid.query;
  const filter = { ...(product && { product }), ...(type && { type }) };
  res.json(await paginate(InventoryLog.find(filter).sort('-createdAt -_id').populate('user', 'name').populate('order', 'orderNumber'), InventoryLog.countDocuments(filter), page));
}
