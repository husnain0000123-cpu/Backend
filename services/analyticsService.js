import env from '../config/env.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Review from '../models/Review.js';
import Inquiry from '../models/Inquiry.js';
import User from '../models/User.js';

/** Revenue counts orders that are paid and not cancelled. */
const PAID = { paymentStatus: 'paid', orderStatus: { $ne: 'cancelled' } };
const timezone = env.storeTimezone;
export const LOW_STOCK = { isActive: true, stock: { $gt: 0 }, $expr: { $lte: ['$stock', '$lowStockThreshold'] } };

export async function overview() {
  const [revenue, totalOrders, pendingOrders, totalProducts, totalCustomers, lowStock, outOfStock, pendingReviews, newInquiries, recentOrders, recentCustomers, alerts] = await Promise.all([
    Order.aggregate([{ $match: PAID }, { $group: { _id: null, total: { $sum: '$total' }, orders: { $sum: 1 } } }]),
    Order.countDocuments(), Order.countDocuments({ orderStatus: 'pending' }), Product.countDocuments(), User.countDocuments({ role: 'customer' }),
    Product.countDocuments(LOW_STOCK), Product.countDocuments({ isActive: true, stock: 0 }),
    Review.countDocuments({ status: 'pending' }), Inquiry.countDocuments({ status: 'new' }),
    Order.find().sort('-createdAt').limit(6).select('orderNumber shippingAddress.fullName total orderStatus paymentStatus createdAt'),
    User.find({ role: 'customer' }).sort('-createdAt').limit(5).select('name email createdAt'),
    Product.find({ isActive: true, $expr: { $lte: ['$stock', '$lowStockThreshold'] } }).sort('stock').limit(6).select('name sku stock lowStockThreshold images'),
  ]);
  return {
    totalRevenue: revenue[0]?.total ?? 0, paidOrders: revenue[0]?.orders ?? 0, totalOrders, pendingOrders, totalProducts, totalCustomers,
    lowStock, outOfStock, pendingReviews, newInquiries, recentOrders, recentCustomers, inventoryAlerts: alerts,
  };
}

const localDay = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);

/** Order value per day for the chosen range, and paid revenue per month for the last 12 months. */
export async function sales(days) {
  const now = new Date();
  const dayKeys = Array.from({ length: days }, (_, i) => localDay(new Date(now.getTime() - (days - 1 - i) * 864e5)));
  const [year, month] = localDay(now).split('-').map(Number);
  const monthKeys = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(year, month - 1 - (11 - i), 1)).toISOString().slice(0, 7));

  const group = (match, format, since) => Order.aggregate([
    { $match: { ...match, createdAt: { $gte: since } } },
    { $group: { _id: { $dateToString: { date: '$createdAt', format, timezone } }, amount: { $sum: '$total' }, orders: { $sum: 1 } } },
  ]);
  const [daily, monthly] = await Promise.all([
    group({ orderStatus: { $ne: 'cancelled' } }, '%Y-%m-%d', new Date(now.getTime() - (days + 1) * 864e5)),
    group(PAID, '%Y-%m', new Date(Date.UTC(year, month - 13, 1))),
  ]);
  const fill = (keys, rows) => {
    const byKey = new Map(rows.map((r) => [r._id, r]));
    return keys.map((key) => ({ date: key, amount: byKey.get(key)?.amount ?? 0, orders: byKey.get(key)?.orders ?? 0 }));
  };
  return { daily: fill(dayKeys, daily), monthly: fill(monthKeys, monthly) };
}

export async function productStats() {
  const [bestSellers, byCategory] = await Promise.all([
    Order.aggregate([
      { $match: { orderStatus: { $ne: 'cancelled' } } }, { $unwind: '$items' },
      { $group: { _id: '$items.product', name: { $last: '$items.name' }, image: { $last: '$items.image' }, units: { $sum: '$items.quantity' }, amount: { $sum: '$items.lineTotal' } } },
      { $sort: { units: -1, amount: -1 } }, { $limit: 6 },
    ]),
    Order.aggregate([
      { $match: { orderStatus: { $ne: 'cancelled' } } }, { $unwind: '$items' },
      { $lookup: { from: 'products', localField: 'items.product', foreignField: '_id', as: 'product' } },
      { $set: { product: { $first: '$product' } } },
      { $lookup: { from: 'categories', localField: 'product.category', foreignField: '_id', as: 'category' } },
      { $group: { _id: { $ifNull: [{ $first: '$category.name' }, 'Deleted products'] }, amount: { $sum: '$items.lineTotal' }, units: { $sum: '$items.quantity' } } },
      { $sort: { amount: -1 } },
    ]),
  ]);
  return { bestSellers, byCategory };
}
