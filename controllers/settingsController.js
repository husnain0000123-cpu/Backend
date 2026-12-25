import StoreSettings from '../models/StoreSettings.js';
import { removeUnusedImages } from '../services/storageService.js';

/** Bank details are shown only to customers who chose to pay by transfer. */
export async function publicSettings(_req, res) {
  const { bankDetails, _id, __v, key, createdAt, updatedAt, ...settings } = (await StoreSettings.current()).toObject();
  res.json({ settings });
}
export const adminSettings = async (_req, res) => res.json({ settings: await StoreSettings.current() });
export async function updateSettings(req, res) {
  const settings = await StoreSettings.current();
  const previous = [settings.logo, settings.favicon];
  settings.set(req.valid.body);
  await settings.save();
  await removeUnusedImages(previous);
  res.json({ settings });
}
