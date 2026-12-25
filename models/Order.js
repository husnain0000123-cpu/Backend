import mongoose from 'mongoose';
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from '../utils/constants.js';

const { ObjectId } = mongoose.Schema.Types;
const amount = { type: Number, required: true, min: 0 };

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, required: true, unique: true },
  user: { type: ObjectId, ref: 'User', required: true },
  // Snapshot of each product at purchase time, so later edits never change past orders.
  items: [{
    _id: false,
    product: { type: ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    slug: String,
    sku: String,
    modelNumber: String,
    image: String,
    listPrice: amount,
    unitPrice: amount,
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: amount,
  }],
  shippingAddress: {
    fullName: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, required: true },
    address: { type: String, required: true },
    city: { type: String, required: true },
    postalCode: { type: String, required: true },
  },
  customerNote: { type: String, default: '' },
  currency: { type: String, required: true },
  subtotal: amount,
  discount: amount,
  shippingCost: amount,
  total: amount,
  paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
  paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'pending', index: true },
  orderStatus: { type: String, enum: ORDER_STATUSES, default: 'pending', index: true },
  statusHistory: [{
    _id: false,
    status: { type: String, enum: ORDER_STATUSES },
    note: { type: String, default: '' },
    changedBy: { type: ObjectId, ref: 'User' },
    at: { type: Date, default: Date.now },
  }],
  // Internal, never sent to customers.
  notes: [{ text: { type: String, required: true }, author: { type: ObjectId, ref: 'User' }, at: { type: Date, default: Date.now } }],
}, { timestamps: true });

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ 'items.product': 1 });

export default mongoose.model('Order', orderSchema);
