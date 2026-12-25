import mongoose from 'mongoose';
import { CATEGORY_GROUPS } from '../utils/constants.js';

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true, maxlength: 80 },
  slug: { type: String, required: true, unique: true },
  description: { type: String, trim: true, maxlength: 400, default: '' },
  image: { type: String, default: '' },
  // Which main navigation entry the category belongs to.
  group: { type: String, enum: CATEGORY_GROUPS, required: true, index: true },
  // Specification labels offered when adding a product of this category.
  specTemplate: [{ type: String, trim: true }],
  displayOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

categorySchema.index({ isActive: 1, displayOrder: 1 });
export default mongoose.model('Category', categorySchema);
