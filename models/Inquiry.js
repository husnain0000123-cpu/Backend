import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;
/** Quotation requests and contact form messages. */
const inquirySchema = new mongoose.Schema({
  type: { type: String, enum: ['quote', 'contact'], required: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  phone: { type: String, trim: true, default: '' },
  company: { type: String, trim: true, default: '' },
  subject: { type: String, trim: true, default: '' },
  message: { type: String, trim: true, default: '' },
  product: { type: ObjectId, ref: 'Product', default: null },
  productName: { type: String, default: '' },
  quantity: { type: Number, min: 1, default: 1 },
  user: { type: ObjectId, ref: 'User', default: null },
  status: { type: String, enum: ['new', 'in_progress', 'closed'], default: 'new', index: true },
  adminNote: { type: String, default: '' },
}, { timestamps: true });

inquirySchema.index({ type: 1, createdAt: -1 });
export default mongoose.model('Inquiry', inquirySchema);
