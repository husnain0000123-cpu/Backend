import mongoose from 'mongoose';

const brandSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true, maxlength: 80 },
  slug: { type: String, required: true, unique: true },
  description: { type: String, trim: true, maxlength: 400, default: '' },
  logo: { type: String, default: '' },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

export default mongoose.model('Brand', brandSchema);
