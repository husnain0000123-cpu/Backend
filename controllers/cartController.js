import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import { combineLines, getCart, priceLines } from '../services/cartService.js';
import AppError, { notFound } from '../utils/AppError.js';

const saveLines = (user, items) => Cart.findOneAndUpdate({ user }, { $set: { items } }, { upsert: true });
const currentLines = async (user) => ((await Cart.findOne({ user }))?.items ?? []).map((i) => ({ product: String(i.product), quantity: i.quantity }));

async function assertStock(productId, quantity) {
  const product = await Product.findOne({ _id: productId, isActive: true }).select('stock name');
  if (!product) throw notFound('Product');
  if (product.stock === 0) throw new AppError(409, `${product.name} is out of stock.`, { code: 'OUT_OF_STOCK' });
  if (product.stock < quantity) throw new AppError(409, `Only ${product.stock} of this product ${product.stock === 1 ? 'is' : 'are'} in stock.`, { code: 'INSUFFICIENT_STOCK' });
}

export const viewCart = async (req, res) => res.json({ cart: await getCart(req.user._id) });
/** Prices a guest's locally stored cart without saving anything. */
export const previewCart = async (req, res) => res.json({ cart: await priceLines(combineLines(req.valid.body.items)) });

export async function addToCart(req, res) {
  const { product, quantity } = req.valid.body;
  const lines = combineLines([...await currentLines(req.user._id), { product, quantity }]);
  await assertStock(product, lines.find((l) => l.product === product).quantity);
  await saveLines(req.user._id, lines);
  res.json({ cart: await getCart(req.user._id) });
}
export async function setQuantity(req, res) {
  const { productId } = req.valid.params;
  await assertStock(productId, req.valid.body.quantity);
  const updated = await Cart.findOneAndUpdate({ user: req.user._id, 'items.product': productId }, { $set: { 'items.$.quantity': req.valid.body.quantity } });
  if (!updated) throw notFound('Cart item');
  res.json({ cart: await getCart(req.user._id) });
}
export async function removeFromCart(req, res) {
  await Cart.updateOne({ user: req.user._id }, { $pull: { items: { product: req.valid.params.productId } } });
  res.json({ cart: await getCart(req.user._id) });
}
/** Adds a guest's items after sign-in. Quantities are capped at the stock that is left. */
export async function mergeCart(req, res) {
  const merged = combineLines([...await currentLines(req.user._id), ...req.valid.body.items]);
  const stock = new Map((await Product.find({ _id: { $in: merged.map((l) => l.product) }, isActive: true }).select('stock')).map((p) => [p.id, p.stock]));
  await saveLines(req.user._id, merged.filter((l) => stock.get(l.product) > 0).map((l) => ({ ...l, quantity: Math.min(l.quantity, stock.get(l.product)) })).slice(0, 100));
  res.json({ cart: await getCart(req.user._id) });
}
