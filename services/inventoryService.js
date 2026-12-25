import InventoryLog from '../models/InventoryLog.js';
import Product from '../models/Product.js';
import AppError, { notFound } from '../utils/AppError.js';

/**
 * Changes stock by a relative amount and records the movement. The stock condition is part of the
 * update itself, so simultaneous orders can never sell the same unit twice.
 */
export async function moveStock({ productId, change, type, reason = '', order, user, sold = 0 }, { session = null, onRollback = () => {} } = {}) {
  const updated = await Product.findOneAndUpdate(
    { _id: productId, ...(change < 0 && { stock: { $gte: -change } }), ...(type === 'sale' && { isActive: true }) },
    { $inc: { stock: change, soldCount: sold } },
    { session, returnDocument: 'after' },
  );
  if (!updated) return null;
  onRollback(() => Product.updateOne({ _id: productId }, { $inc: { stock: -change, soldCount: -sold } }));
  const [log] = await InventoryLog.create([{
    product: productId, productName: updated.name, type, change, previousStock: updated.stock - change, newStock: updated.stock, reason, order, user,
  }], { session });
  onRollback(() => InventoryLog.deleteOne({ _id: log._id }));
  return updated;
}

/** Manual correction from the admin dashboard. */
export async function adjustStock({ productId, mode, quantity, reason, user }) {
  if (mode === 'adjust') {
    if (quantity === 0) throw new AppError(400, 'Enter how many units to add or remove.');
    const updated = await moveStock({ productId, change: quantity, type: 'adjustment', reason, user });
    if (updated) return updated;
    throw (await Product.exists({ _id: productId })) ? new AppError(409, 'That would take stock below zero.') : notFound('Product');
  }
  const before = await Product.findOneAndUpdate({ _id: productId }, { $set: { stock: quantity } }, { returnDocument: 'before' });
  if (!before) throw notFound('Product');
  if (before.stock !== quantity) {
    await InventoryLog.create({
      product: productId, productName: before.name, type: 'adjustment', change: quantity - before.stock, previousStock: before.stock, newStock: quantity, reason, user,
    });
  }
  return Product.findById(productId);
}
