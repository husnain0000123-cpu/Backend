import mongoose from 'mongoose';
import { runAtomic } from '../config/db.js';
import Brand from '../models/Brand.js';
import Cart from '../models/Cart.js';
import Category from '../models/Category.js';
import InventoryLog from '../models/InventoryLog.js';
import Product from '../models/Product.js';
import Review from '../models/Review.js';
import Wishlist from '../models/Wishlist.js';
import { LOW_STOCK } from '../services/analyticsService.js';
import { adjustStock } from '../services/inventoryService.js';
import { removeUnusedImages } from '../services/storageService.js';
import AppError, { notFound } from '../utils/AppError.js';
import { CONDITIONS } from '../utils/constants.js';
import { escapeRegex, paginate, searchFilter, uniqueSlug } from '../utils/helpers.js';

const CARD_FIELDS = '-description -specifications -deliveryInfo';
const RELATIONS = [{ path: 'brand', select: 'name slug logo' }, { path: 'category', select: 'name slug group' }];
const SORTS = {
  newest: { createdAt: -1, _id: -1 }, price_asc: { effectivePrice: 1, _id: 1 }, price_desc: { effectivePrice: -1, _id: 1 },
  popular: { soldCount: -1, ratingAverage: -1, _id: 1 },
};

/** Words match name, model or SKU; a word that names a brand matches that brand's products too. */
async function textFilter(text) {
  const filter = searchFilter(text, ['name', 'modelNumber', 'sku']);
  const brands = await Brand.find({ name: { $in: text.split(/\s+/).filter(Boolean).slice(0, 8).map((w) => new RegExp(escapeRegex(w), 'i')) } }).select('name');
  filter.$and.forEach((clause) => {
    const pattern = new RegExp(clause.$or[0].name.$regex, 'i');
    const matching = brands.filter((b) => pattern.test(b.name)).map((b) => b._id);
    if (matching.length) clause.$or.push({ brand: { $in: matching } });
  });
  return filter;
}

export async function listProducts(req, res) {
  const q = req.valid.query;
  const filter = { isActive: true };
  if (q.search) Object.assign(filter, await textFilter(q.search));
  if (q.category?.length || q.group) {
    filter.category = { $in: await Category.distinct('_id', { ...(q.category?.length && { slug: { $in: q.category } }), ...(q.group && { group: q.group }) }) };
  }
  if (q.brand?.length) filter.brand = { $in: await Brand.distinct('_id', { slug: { $in: q.brand } }) };
  const conditions = q.condition?.filter((c) => CONDITIONS.includes(c));
  if (conditions?.length) filter.condition = { $in: conditions };
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    filter.effectivePrice = { ...(q.minPrice !== undefined && { $gte: q.minPrice }), ...(q.maxPrice !== undefined && { $lte: q.maxPrice }) };
  }
  if (q.availability) filter.stock = q.availability === 'in_stock' ? { $gt: 0 } : 0;
  if (q.featured) filter.isFeatured = true;
  if (q.onSale) filter.discountPrice = { $ne: null };
  if (q.exclude) filter._id = { $ne: q.exclude };
  res.json(await paginate(Product.find(filter).select(CARD_FIELDS).populate(RELATIONS).sort(SORTS[q.sort]), Product.countDocuments(filter), q));
}

export async function listAdminProducts(req, res) {
  const { search, category, brand, status, ...page } = req.valid.query;
  const filter = {
    ...(search && await textFilter(search)), ...(category && { category }), ...(brand && { brand }),
    ...({ active: { isActive: true }, inactive: { isActive: false }, featured: { isFeatured: true }, low_stock: LOW_STOCK, out_of_stock: { stock: 0 } }[status]),
  };
  res.json(await paginate(Product.find(filter).select(CARD_FIELDS).populate(RELATIONS).sort('-createdAt _id'), Product.countDocuments(filter), page));
}

const byIdOrSlug = (key) => (mongoose.isValidObjectId(key) && String(key).length === 24 ? { _id: key } : { slug: String(key) });

export async function getProduct(req, res) {
  const product = await Product.findOne({ ...byIdOrSlug(req.params.id), isActive: true }).populate(RELATIONS);
  if (!product) throw notFound('Product');
  res.json({ product });
}
export async function getAdminProduct(req, res) {
  const product = await Product.findById(req.valid.params.id);
  if (!product) throw notFound('Product');
  res.json({ product });
}
export async function getRelated(req, res) {
  const product = await Product.findOne({ ...byIdOrSlug(req.params.id), isActive: true });
  if (!product) throw notFound('Product');
  const base = { isActive: true, _id: { $ne: product._id } };
  const items = await Product.find({ ...base, category: product.category }).select(CARD_FIELDS).populate(RELATIONS).sort('-soldCount _id').limit(4);
  if (items.length < 4) {
    items.push(...await Product.find({ ...base, _id: { $nin: [product._id, ...items.map((i) => i._id)] }, brand: product.brand }).select(CARD_FIELDS).populate(RELATIONS).sort('-soldCount _id').limit(4 - items.length));
  }
  res.json({ items });
}

async function assertRelations({ brand, category }) {
  const [brandOk, categoryOk] = await Promise.all([Brand.exists({ _id: brand }), Category.exists({ _id: category })]);
  if (!brandOk) throw new AppError(400, 'That brand no longer exists.', { errors: { brand: 'That brand no longer exists.' } });
  if (!categoryOk) throw new AppError(400, 'That category no longer exists.', { errors: { category: 'That category no longer exists.' } });
}

export async function createProduct(req, res) {
  const data = req.valid.body;
  await assertRelations(data);
  const product = await Product.create({ ...data, stock: data.stock ?? 0, slug: await uniqueSlug(Product, data.name) });
  if (product.stock > 0) {
    await InventoryLog.create({ product: product._id, productName: product.name, type: 'initial', change: product.stock, previousStock: 0, newStock: product.stock, reason: 'Product created', user: req.user._id });
  }
  res.status(201).json({ product });
}

export async function updateProduct(req, res) {
  const { stock, ...data } = req.valid.body;
  const product = await Product.findById(req.valid.params.id);
  if (!product) throw notFound('Product');
  await assertRelations(data);
  const previousImages = product.images.map((i) => i.url);
  if (data.name !== product.name) data.slug = await uniqueSlug(Product, data.name, product._id);
  product.set(data);
  await product.save();
  // Stock goes through the inventory service, which logs it. It is only sent when it was edited.
  if (stock !== undefined) await adjustStock({ productId: product._id, mode: 'set', quantity: stock, reason: 'Edited on the product form', user: req.user._id });
  await removeUnusedImages(previousImages);
  res.json({ product: await Product.findById(product._id) });
}

export async function setProductStatus(req, res) {
  const product = await Product.findByIdAndUpdate(req.valid.params.id, req.valid.body, { returnDocument: 'after' });
  if (!product) throw notFound('Product');
  res.json({ product });
}

export async function deleteProduct(req, res) {
  const { id } = req.valid.params;
  const product = await runAtomic(async ({ session }) => {
    const deleted = await Product.findByIdAndDelete(id, { session });
    if (!deleted) throw notFound('Product');
    await Review.deleteMany({ product: id }, { session });
    await Wishlist.updateMany({ products: id }, { $pull: { products: id } }, { session });
    await Cart.updateMany({ 'items.product': id }, { $pull: { items: { product: id } } }, { session });
    return deleted;
  });
  await removeUnusedImages(product.images.map((i) => i.url));
  res.json({ message: 'Product deleted.' });
}
