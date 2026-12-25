import Address from '../models/Address.js';
import Product from '../models/Product.js';
import Wishlist from '../models/Wishlist.js';
import AppError, { notFound } from '../utils/AppError.js';

// ---------- addresses ----------
const list = (user) => Address.find({ user }).sort('-isDefault -createdAt');
async function keepOneDefault(user, preferred) {
  if (preferred) await Address.updateMany({ user, _id: { $ne: preferred } }, { isDefault: false });
  else if (!(await Address.exists({ user, isDefault: true }))) await Address.findOneAndUpdate({ user }, { isDefault: true }, { sort: '-createdAt' });
}
export const listAddresses = async (req, res) => res.json({ items: await list(req.user._id) });
export async function createAddress(req, res) {
  const user = req.user._id;
  if (await Address.countDocuments({ user }) >= 20) throw new AppError(400, 'You can save up to 20 addresses.');
  const address = await Address.create({ ...req.valid.body, user });
  await keepOneDefault(user, address.isDefault && address._id);
  res.status(201).json({ items: await list(user) });
}
export async function updateAddress(req, res) {
  const user = req.user._id;
  const address = await Address.findOneAndUpdate({ _id: req.valid.params.id, user }, req.valid.body, { returnDocument: 'after' });
  if (!address) throw notFound('Address');
  await keepOneDefault(user, address.isDefault && address._id);
  res.json({ items: await list(user) });
}
export async function deleteAddress(req, res) {
  const user = req.user._id;
  if (!(await Address.findOneAndDelete({ _id: req.valid.params.id, user }))) throw notFound('Address');
  await keepOneDefault(user);
  res.json({ items: await list(user) });
}

// ---------- wishlist ----------
async function wishlist(user) {
  const saved = await Wishlist.findOne({ user }).populate({
    path: 'products', match: { isActive: true }, select: '-description -specifications -deliveryInfo',
    populate: [{ path: 'brand', select: 'name slug' }, { path: 'category', select: 'name slug' }],
  });
  return { items: saved?.products ?? [] };
}
export const viewWishlist = async (req, res) => res.json(await wishlist(req.user._id));
export async function addToWishlist(req, res) {
  const { productId } = req.valid.params;
  if (!(await Product.exists({ _id: productId, isActive: true }))) throw notFound('Product');
  await Wishlist.updateOne({ user: req.user._id }, { $addToSet: { products: productId } }, { upsert: true });
  res.json(await wishlist(req.user._id));
}
export async function removeFromWishlist(req, res) {
  await Wishlist.updateOne({ user: req.user._id }, { $pull: { products: req.valid.params.productId } });
  res.json(await wishlist(req.user._id));
}
