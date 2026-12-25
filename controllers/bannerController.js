import Banner from '../models/Banner.js';
import { removeUnusedImages } from '../services/storageService.js';
import { notFound } from '../utils/AppError.js';

export async function listBanners(_req, res) {
  res.json({ items: await Banner.find(Banner.liveFilter()).sort('displayOrder createdAt').select('-createdAt -updatedAt -isActive') });
}
export async function listAdminBanners(_req, res) {
  res.json({ items: await Banner.find().sort('placement displayOrder createdAt') });
}
export async function createBanner(req, res) {
  res.status(201).json({ banner: await Banner.create(req.valid.body) });
}
export async function updateBanner(req, res) {
  const banner = await Banner.findById(req.valid.params.id);
  if (!banner) throw notFound('Banner');
  const previousImage = banner.image;
  banner.set(req.valid.body);
  await banner.save();
  await removeUnusedImages([previousImage]);
  res.json({ banner });
}
export async function setBannerStatus(req, res) {
  const banner = await Banner.findByIdAndUpdate(req.valid.params.id, req.valid.body, { returnDocument: 'after' });
  if (!banner) throw notFound('Banner');
  res.json({ banner });
}
export async function deleteBanner(req, res) {
  const banner = await Banner.findByIdAndDelete(req.valid.params.id);
  if (!banner) throw notFound('Banner');
  await removeUnusedImages([banner.image]);
  res.json({ message: 'Banner deleted.' });
}
