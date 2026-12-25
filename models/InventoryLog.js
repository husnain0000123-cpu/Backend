import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;
const logSchema = new mongoose.Schema({
  product: { type: ObjectId, ref: 'Product', required: true },
  // Kept so that history stays readable after a product is deleted.
  productName: String,
  type: { type: String, enum: ['initial', 'sale', 'cancellation', 'adjustment'], required: true },
  change: { type: Number, required: true },
  previousStock: { type: Number, required: true },
  newStock: { type: Number, required: true },
  reason: { type: String, default: '' },
  order: { type: ObjectId, ref: 'Order' },
  user: { type: ObjectId, ref: 'User' },
}, { timestamps: { createdAt: true, updatedAt: false } });

logSchema.index({ product: 1, createdAt: -1 });
logSchema.index({ createdAt: -1 });
export default mongoose.model('InventoryLog', logSchema);
