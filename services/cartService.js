import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import StoreSettings from '../models/StoreSettings.js';

const CART_FIELDS = 'name slug sku modelNumber images price discountPrice effectivePrice stock isActive condition brand';

/** The single place where order amounts are calculated. Everything is in integer minor units. */
export function calculateTotals(lines, settings) {
  const subtotal = lines.reduce((sum, l) => sum + l.product.price * l.quantity, 0);
  const net = lines.reduce((sum, l) => sum + l.product.effectivePrice * l.quantity, 0);
  const isFree = net === 0 || (settings.freeShippingThreshold > 0 && net >= settings.freeShippingThreshold);
  const shippingCost = isFree ? 0 : settings.shippingFlatRate;
  return { subtotal, discount: subtotal - net, shippingCost, total: net + shippingCost };
}

/** Prices raw {product, quantity} lines from the database and flags those that cannot be ordered. */
export async function priceLines(rawLines, session = null) {
  const settings = await StoreSettings.current();
  const products = await Product.find({ _id: { $in: rawLines.map((l) => l.product) } }).select(CART_FIELDS).populate('brand', 'name slug').session(session);
  const byId = new Map(products.map((p) => [p.id, p]));
  const items = [];
  for (const { product: id, quantity } of rawLines) {
    const product = byId.get(String(id));
    if (!product) continue;
    let issue = null;
    if (!product.isActive) issue = 'unavailable';
    else if (product.stock === 0) issue = 'out_of_stock';
    else if (product.stock < quantity) issue = 'insufficient_stock';
    items.push({ product, quantity, issue });
  }
  const sellable = items.filter((i) => i.issue !== 'unavailable' && i.issue !== 'out_of_stock');
  return {
    items, ...calculateTotals(sellable, settings), currency: settings.currency,
    freeShippingThreshold: settings.freeShippingThreshold, itemCount: items.reduce((n, i) => n + i.quantity, 0),
    canCheckout: items.length > 0 && items.every((i) => !i.issue),
  };
}

export async function getCart(userId) {
  const cart = await Cart.findOne({ user: userId });
  return priceLines(cart?.items ?? []);
}

/** Adds up repeated products so that each appears once. */
export function combineLines(lines) {
  const quantities = new Map();
  for (const { product, quantity } of lines) quantities.set(String(product), (quantities.get(String(product)) ?? 0) + quantity);
  return [...quantities].map(([product, quantity]) => ({ product, quantity: Math.min(quantity, 999) }));
}
