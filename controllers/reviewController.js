import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Review from '../models/Review.js';
import { refreshRating } from '../services/reviewService.js';
import AppError, { notFound } from '../utils/AppError.js';
import { paginate } from '../utils/helpers.js';

const purchase = (user, product) => Order.findOne({ user, orderStatus: 'delivered', 'items.product': product }).select('_id').sort('-createdAt');

export async function listProductReviews(req, res) {
  const { productId } = req.valid.params;
  const filter = { product: productId, status: 'approved' };
  const [page, mine, order] = await Promise.all([
    paginate(Review.find(filter).sort('-createdAt').populate('user', 'name'), Review.countDocuments(filter), req.valid.query),
    req.user && Review.findOne({ product: productId, user: req.user._id }).select('status rating'),
    req.user && purchase(req.user._id, productId),
  ]);
  const items = page.items.map(({ _id, rating, title, comment, createdAt, user }) => ({ _id, rating, title, comment, createdAt, author: user?.name ?? 'Customer' }));
  res.json({ ...page, items, myReview: mine ?? null, canReview: Boolean(order && !mine) });
}
export async function createReview(req, res) {
  const { productId } = req.valid.params;
  if (!(await Product.exists({ _id: productId, isActive: true }))) throw notFound('Product');
  const order = await purchase(req.user._id, productId);
  if (!order) throw new AppError(403, 'Only customers who received this product can review it.', { code: 'NOT_PURCHASED' });
  if (await Review.exists({ product: productId, user: req.user._id })) throw new AppError(409, 'You have already reviewed this product.');
  await Review.create({ ...req.valid.body, product: productId, user: req.user._id, order: order._id });
  res.status(201).json({ message: 'Thank you. Your review will appear once it has been checked.' });
}

// ---------- administration ----------
export async function listReviews(req, res) {
  const { status, ...page } = req.valid.query;
  const filter = { ...(status && { status }) };
  res.json(await paginate(Review.find(filter).sort('-createdAt').populate('user', 'name email').populate('product', 'name slug images').populate('order', 'orderNumber'), Review.countDocuments(filter), page));
}
export async function setReviewStatus(req, res) {
  const review = await Review.findByIdAndUpdate(req.valid.params.id, req.valid.body, { returnDocument: 'after' });
  if (!review) throw notFound('Review');
  await refreshRating(review.product);
  res.json({ review });
}
export async function deleteReview(req, res) {
  const review = await Review.findByIdAndDelete(req.valid.params.id);
  if (!review) throw notFound('Review');
  await refreshRating(review.product);
  res.json({ message: 'Review deleted.' });
}
