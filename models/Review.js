import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;
const reviewSchema = new mongoose.Schema({
  product: { type: ObjectId, ref: 'Product', required: true },
  user: { type: ObjectId, ref: 'User', required: true },
  order: { type: ObjectId, ref: 'Order', required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  title: { type: String, trim: true, maxlength: 120, default: '' },
  comment: { type: String, required: true, trim: true, maxlength: 2000 },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
}, { timestamps: true });

reviewSchema.index({ product: 1, user: 1 }, { unique: true });
export default mongoose.model('Review', reviewSchema);
