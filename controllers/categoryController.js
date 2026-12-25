import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { removeUnusedImages } from '../services/storageService.js';
import AppError, { notFound } from '../utils/AppError.js';
import { uniqueSlug } from '../utils/helpers.js';

const withCounts = async (categories, match) => {
  const counts = new Map((await Product.aggregate([{ $match: match }, { $group: { _id: '$category', n: { $sum: 1 } } }])).map((r) => [String(r._id), r.n]));
  return categories.map((c) => ({ ...c, productCount: counts.get(String(c._id)) ?? 0 }));
};

export async function listCategories(_req, res) {
  res.json({ items: await withCounts(await Category.find({ isActive: true }).sort('displayOrder name').lean(), { isActive: true }) });
}
export async function listAdminCategories(_req, res) {
  res.json({ items: await withCounts(await Category.find().sort('displayOrder name').lean(), {}) });
}
export async function createCategory(req, res) {
  const category = await Category.create({ ...req.valid.body, slug: await uniqueSlug(Category, req.valid.body.name) });
  res.status(201).json({ category });
}
export async function updateCategory(req, res) {
  const category = await Category.findById(req.valid.params.id);
  if (!category) throw notFound('Category');
  const previousImage = category.image;
  category.set(req.valid.body);
  if (category.isModified('name')) category.slug = await uniqueSlug(Category, category.name, category._id);
  await category.save();
  await removeUnusedImages([previousImage]);
  res.json({ category });
}
/** A category with products can only be deleted together with a category that takes them over. */
export async function deleteCategory(req, res) {
  const { id } = req.valid.params;
  const { reassignTo } = req.valid.query;
  const category = await Category.findById(id);
  if (!category) throw notFound('Category');
  if (reassignTo) {
    if (reassignTo === id || !(await Category.exists({ _id: reassignTo }))) throw new AppError(400, 'Choose another category to move the products to.');
    await Product.updateMany({ category: id }, { category: reassignTo });
  }
  const productCount = await Product.countDocuments({ category: id });
  if (productCount) throw new AppError(409, `This category still contains ${productCount} product${productCount === 1 ? '' : 's'}. Move them to another category first.`, { code: 'CATEGORY_IN_USE' });
  await category.deleteOne();
  await removeUnusedImages([category.image]);
  res.json({ message: 'Category deleted.' });
}
