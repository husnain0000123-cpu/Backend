import Brand from '../models/Brand.js';
import Product from '../models/Product.js';
import { removeUnusedImages } from '../services/storageService.js';
import AppError, { notFound } from '../utils/AppError.js';
import { uniqueSlug } from '../utils/helpers.js';

const withCounts = async (brands, match) => {
  const counts = new Map((await Product.aggregate([{ $match: match }, { $group: { _id: '$brand', n: { $sum: 1 } } }])).map((r) => [String(r._id), r.n]));
  return brands.map((b) => ({ ...b, productCount: counts.get(String(b._id)) ?? 0 }));
};

export async function listBrands(_req, res) {
  res.json({ items: await withCounts(await Brand.find({ isActive: true }).sort('name').lean(), { isActive: true }) });
}
export async function listAdminBrands(_req, res) {
  res.json({ items: await withCounts(await Brand.find().sort('name').lean(), {}) });
}
export async function createBrand(req, res) {
  const brand = await Brand.create({ ...req.valid.body, slug: await uniqueSlug(Brand, req.valid.body.name) });
  res.status(201).json({ brand });
}
export async function updateBrand(req, res) {
  const brand = await Brand.findById(req.valid.params.id);
  if (!brand) throw notFound('Brand');
  const previousLogo = brand.logo;
  brand.set(req.valid.body);
  if (brand.isModified('name')) brand.slug = await uniqueSlug(Brand, brand.name, brand._id);
  await brand.save();
  await removeUnusedImages([previousLogo]);
  res.json({ brand });
}
export async function deleteBrand(req, res) {
  const { id } = req.valid.params;
  const productCount = await Product.countDocuments({ brand: id });
  if (productCount) throw new AppError(409, `${productCount} product${productCount === 1 ? ' uses' : 's use'} this brand. Change their brand first, or deactivate the brand instead.`, { code: 'BRAND_IN_USE' });
  const brand = await Brand.findByIdAndDelete(id);
  if (!brand) throw notFound('Brand');
  await removeUnusedImages([brand.logo]);
  res.json({ message: 'Brand deleted.' });
}
