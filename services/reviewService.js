import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Review from '../models/Review.js';

/** Recalculates a product's rating from its approved reviews. */
export async function refreshRating(productId) {
  const [stats] = await Review.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(String(productId)), status: 'approved' } },
    { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Product.updateOne({ _id: productId }, { ratingAverage: stats ? Math.round(stats.average * 10) / 10 : 0, ratingCount: stats?.count ?? 0 });
}
