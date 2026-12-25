import mongoose from 'mongoose';

const bannerSchema = new mongoose.Schema({
  placement: { type: String, enum: ['hero', 'promo'], default: 'promo' },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  subtitle: { type: String, trim: true, maxlength: 80, default: '' },
  description: { type: String, trim: true, maxlength: 300, default: '' },
  image: { type: String, required: true },
  buttonText: { type: String, trim: true, maxlength: 40, default: '' },
  buttonLink: { type: String, trim: true, maxlength: 300, default: '' },
  secondaryButtonText: { type: String, trim: true, maxlength: 40, default: '' },
  secondaryButtonLink: { type: String, trim: true, maxlength: 300, default: '' },
  displayOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
  startDate: { type: Date, default: null },
  endDate: { type: Date, default: null },
}, { timestamps: true });

bannerSchema.index({ isActive: 1, placement: 1, displayOrder: 1 });

/** Banners that should be visible at the given moment. */
bannerSchema.statics.liveFilter = (now = new Date()) => ({
  isActive: true,
  $and: [
    { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
    { $or: [{ endDate: null }, { endDate: { $gt: now } }] },
  ],
});
export default mongoose.model('Banner', bannerSchema);
