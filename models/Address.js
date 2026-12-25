import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;
export default mongoose.model('Address', new mongoose.Schema({
  user: { type: ObjectId, ref: 'User', required: true, index: true },
  label: { type: String, trim: true, default: 'Office' },
  fullName: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  address: { type: String, required: true, trim: true },
  city: { type: String, required: true, trim: true },
  postalCode: { type: String, required: true, trim: true },
  isDefault: { type: Boolean, default: false },
}, { timestamps: true }));
