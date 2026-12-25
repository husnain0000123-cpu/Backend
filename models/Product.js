import mongoose from 'mongoose';
import { CONDITIONS, MAX_AMOUNT } from '../utils/constants.js';

const { ObjectId } = mongoose.Schema.Types;
const integer = { validator: Number.isInteger, message: '{PATH} must be a whole number of minor currency units.' };

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  slug: { type: String, required: true, unique: true },
  shortDescription: { type: String, trim: true, maxlength: 300, default: '' },
  description: { type: String, trim: true, maxlength: 8000, default: '' },
  sku: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 60 },
  modelNumber: { type: String, trim: true, maxlength: 80, default: '' },
  brand: { type: ObjectId, ref: 'Brand', required: true, index: true },
  category: { type: ObjectId, ref: 'Category', required: true, index: true },
  images: [{ _id: false, url: { type: String, required: true }, alt: { type: String, default: '' } }],
  // All amounts are integers in minor units (paisa, cents).
  price: { type: Number, required: true, min: 1, max: MAX_AMOUNT, validate: integer },
  discountPrice: { type: Number, default: null, min: 1, validate: { validator: (v) => v === null || Number.isInteger(v), message: integer.message } },
  // What the customer pays; derived, so that price filters and sorting can use an index.
  effectivePrice: { type: Number, index: true },
  stock: { type: Number, required: true, default: 0, min: 0, validate: { validator: Number.isInteger, message: 'Stock must be a whole number.' } },
  lowStockThreshold: { type: Number, default: 5, min: 0 },
  condition: { type: String, enum: CONDITIONS, default: 'new', index: true },
  warranty: { type: String, trim: true, maxlength: 300, default: '' },
  deliveryInfo: { type: String, trim: true, maxlength: 500, default: '' },
  specifications: [{ _id: false, label: { type: String, required: true, trim: true }, value: { type: String, required: true, trim: true } }],
  isFeatured: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
  soldCount: { type: Number, default: 0, min: 0 },
  ratingAverage: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 },
}, { timestamps: true });

productSchema.index({ isActive: 1, createdAt: -1 });
productSchema.index({ isActive: 1, soldCount: -1 });
productSchema.index({ isActive: 1, isFeatured: 1 });

productSchema.pre('validate', function setEffectivePrice() {
  if (this.discountPrice !== null && this.discountPrice !== undefined && this.discountPrice >= this.price) {
    this.invalidate('discountPrice', 'Discounted price must be lower than the regular price.');
  }
  this.effectivePrice = this.discountPrice ?? this.price;
});

export default mongoose.model('Product', productSchema);
