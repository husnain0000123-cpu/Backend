import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { v2 as cloudinary } from 'cloudinary';
import env from '../config/env.js';
import AppError from '../utils/AppError.js';
import Banner from '../models/Banner.js';
import Brand from '../models/Brand.js';
import Category from '../models/Category.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import StoredImage from '../models/StoredImage.js';
import StoreSettings from '../models/StoreSettings.js';

export const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(import.meta.dirname ?? process.cwd(), '..', 'uploads'); // Not defined inside the Netlify bundle.
const FORMATS = new Set(['jpeg', 'png', 'webp', 'heif', 'avif']);

if (env.storageDriver === 'cloudinary') {
  cloudinary.config({ cloud_name: env.cloudinary.cloudName, api_key: env.cloudinary.apiKey, api_secret: env.cloudinary.apiSecret, secure: true });
}

const newName = () => `${Date.now().toString(36)}-${crypto.randomBytes(8).toString('hex')}.webp`;
const drivers = {
  local: {
    async save(buffer) {
      const name = newName();
      await fs.mkdir(UPLOAD_DIR, { recursive: true });
      await fs.writeFile(path.join(UPLOAD_DIR, name), buffer);
      return `/uploads/${name}`;
    },
    async remove(url) {
      if (url.startsWith('/uploads/')) await fs.rm(path.join(UPLOAD_DIR, path.basename(url)), { force: true });
    },
  },
  database: {
    async save(buffer) {
      const image = await StoredImage.create({ _id: newName(), data: buffer });
      return `/uploads/${image._id}`;
    },
    async remove(url) {
      if (url.startsWith('/uploads/')) await StoredImage.deleteOne({ _id: path.basename(url) });
    },
  },
  cloudinary: {
    save: (buffer) => new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream({ folder: env.cloudinary.folder, resource_type: 'image' },
        (error, result) => (error ? reject(error) : resolve(result.secure_url))).end(buffer);
    }),
    async remove(url) {
      const match = url.match(/\/upload\/(?:v\d+\/)?(.+)\.\w+$/);
      if (match && url.includes(`/${env.cloudinary.cloudName}/`)) await cloudinary.uploader.destroy(match[1]);
    },
  },
};
const driver = drivers[env.storageDriver];

/** Serves pictures kept in the database. */
export async function sendStoredImage(req, res, next) {
  const image = await StoredImage.findById(req.params.name);
  if (!image) return next();
  return res.set({ 'Cache-Control': 'public, max-age=2592000, immutable', 'Netlify-CDN-Cache-Control': 'public, durable, max-age=2592000' }).type('webp').send(image.data);
}

/** Decodes the file (rejecting anything that is not really an image), strips metadata and stores it as WebP. */
export async function storeImage(buffer) {
  let output;
  try {
    const image = sharp(buffer, { limitInputPixels: 50_000_000 });
    const { format } = await image.metadata();
    if (!FORMATS.has(format)) throw new Error(`Unsupported format ${format}`);
    output = await image.rotate().resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
  } catch {
    throw new AppError(415, 'That file is not a valid JPG, PNG, WebP or AVIF image.');
  }
  return driver.save(output);
}

const isReferenced = async (url) => {
  const checks = await Promise.all([
    Product.exists({ 'images.url': url }), Category.exists({ image: url }), Brand.exists({ logo: url }),
    Banner.exists({ image: url }), Order.exists({ 'items.image': url }), StoreSettings.exists({ $or: [{ logo: url }, { favicon: url }] }),
  ]);
  return checks.some(Boolean);
};

/** Deletes files nothing refers to any more. Past orders keep the pictures of what was bought. */
export async function removeUnusedImages(urls) {
  for (const url of new Set(urls.filter(Boolean))) {
    try {
      if (!(await isReferenced(url))) await driver.remove(url);
    } catch (error) {
      console.error(`Could not remove image ${url}:`, error.message);
    }
  }
}
