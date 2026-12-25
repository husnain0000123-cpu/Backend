import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;
export default mongoose.model('Wishlist', new mongoose.Schema({
  user: { type: ObjectId, ref: 'User', required: true, unique: true },
  products: [{ type: ObjectId, ref: 'Product' }],
}, { timestamps: true }));
