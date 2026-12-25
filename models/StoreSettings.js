import mongoose from 'mongoose';

const text = (value = '') => ({ type: String, trim: true, default: value });
const settingsSchema = new mongoose.Schema({
  key: { type: String, default: 'main', unique: true, immutable: true },
  storeName: text('Khan Copier Solutions'),
  // Shown on the contact and about pages. Leave empty to hide it.
  ownerName: text(),
  tagline: text('Print, copy, scan and more'),
  logo: text(),
  favicon: text(),
  contactEmail: text(),
  phone: text(),
  whatsapp: text(),
  address: text(),
  businessHours: text(),
  socialLinks: { facebook: text(), instagram: text(), linkedin: text(), youtube: text(), x: text() },
  footerText: text(),
  aboutText: text(),
  currency: text('PKR'),
  shippingFlatRate: { type: Number, default: 0, min: 0 },
  // 0 turns free delivery off.
  freeShippingThreshold: { type: Number, default: 0, min: 0 },
  bankDetails: text(),
  policies: { shipping: text(), returns: text(), warranty: text(), privacy: text(), terms: text() },
}, { timestamps: true });

settingsSchema.statics.current = async function current() {
  return (await this.findOne({ key: 'main' }))
    ?? this.findOneAndUpdate({ key: 'main' }, {}, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
};
export default mongoose.model('StoreSettings', settingsSchema);
