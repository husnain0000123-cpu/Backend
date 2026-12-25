import { runAtomic } from '../config/db.js';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import AppError, { notFound } from '../utils/AppError.js';
import { STATUS_TRANSITIONS } from '../utils/constants.js';
import { createOrderNumber } from '../utils/helpers.js';
import { priceLines } from './cartService.js';
import { moveStock } from './inventoryService.js';
import { paymentMethods } from './paymentService.js';

/** Turns the customer's saved cart into an order: price, reserve stock, store, empty the cart. */
export async function placeOrder(user, { shippingAddress, customerNote, paymentMethod, expectedTotal }) {
  const order = await runAtomic(async ({ session, onRollback }) => {
    // Claiming the cart first makes a double click harmless: the second request finds it empty.
    const cart = await Cart.findOneAndUpdate({ user: user._id, 'items.0': { $exists: true } }, { $set: { items: [] } }, { session, returnDocument: 'before' });
    if (!cart) throw new AppError(400, 'Your cart is empty.', { code: 'CART_EMPTY' });
    onRollback(() => Cart.updateOne({ user: user._id }, { $set: { items: cart.items } }));

    const priced = await priceLines(cart.items, session);
    if (!priced.canCheckout) throw new AppError(409, 'Some items in your cart are no longer available in the quantity you chose. Please review your cart.', { code: 'CART_CHANGED' });
    if (priced.total !== expectedTotal) throw new AppError(409, 'Prices changed since you opened checkout. Please review the updated total.', { code: 'TOTAL_CHANGED' });

    const now = new Date();
    const draft = new Order({
      orderNumber: createOrderNumber(now), user: user._id, shippingAddress, customerNote, paymentMethod,
      currency: priced.currency, subtotal: priced.subtotal, discount: priced.discount, shippingCost: priced.shippingCost, total: priced.total,
      items: priced.items.map(({ product, quantity }) => ({
        product: product._id, name: product.name, slug: product.slug, sku: product.sku, modelNumber: product.modelNumber, image: product.images[0]?.url,
        listPrice: product.price, unitPrice: product.effectivePrice, quantity, lineTotal: product.effectivePrice * quantity,
      })),
      statusHistory: [{ status: 'pending', note: 'Order placed', changedBy: user._id, at: now }],
    });
    for (const item of draft.items) {
      const moved = await moveStock({ productId: item.product, change: -item.quantity, sold: item.quantity, type: 'sale', reason: `Order ${draft.orderNumber}`, order: draft._id, user: user._id }, { session, onRollback });
      if (!moved) throw new AppError(409, `${item.name} has just sold out or has too little stock left.`, { code: 'CART_CHANGED' });
    }
    await draft.save({ session });
    return draft;
  });
  const payment = await paymentMethods[paymentMethod].begin(order);
  return { order, payment };
}

/** Moves an order along its lifecycle. Cancelling returns the stock exactly once. */
export async function changeOrderStatus({ orderId, status, note = '', user, allowedFrom }) {
  return runAtomic(async ({ session, onRollback }) => {
    const order = await Order.findById(orderId).session(session);
    if (!order) throw notFound('Order');
    const from = order.orderStatus;
    if (!STATUS_TRANSITIONS[from].includes(status) || (allowedFrom && !allowedFrom.includes(from))) {
      throw new AppError(409, `An order that is ${from} cannot be changed to ${status}.`, { code: 'INVALID_TRANSITION' });
    }
    const paidNow = status === 'delivered' && order.paymentStatus === 'pending' && paymentMethods[order.paymentMethod]?.paidOnDelivery;
    const updated = await Order.findOneAndUpdate(
      { _id: orderId, orderStatus: from },
      { $set: { orderStatus: status, ...(paidNow && { paymentStatus: 'paid' }) }, $push: { statusHistory: { status, note, changedBy: user._id, at: new Date() } } },
      { session, returnDocument: 'after' },
    );
    if (!updated) throw new AppError(409, 'This order was just changed by someone else. Please reload it.');
    onRollback(() => Order.updateOne({ _id: orderId }, { $set: { orderStatus: from, paymentStatus: order.paymentStatus, statusHistory: order.statusHistory } }));
    if (status === 'cancelled') {
      for (const item of order.items) {
        // A product deleted since the order was placed has no stock to return.
        await moveStock({ productId: item.product, change: item.quantity, sold: -item.quantity, type: 'cancellation', reason: `Order ${order.orderNumber} cancelled`, order: order._id, user: user._id }, { session, onRollback });
      }
    }
    return updated;
  });
}
