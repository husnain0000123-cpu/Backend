/**
 * npm run seed         adds the demo catalogue to an empty database
 * npm run seed:demo    the same, plus demo customers, orders and reviews for trying the dashboard
 * npm run seed:reset   deletes all store data except administrators (add -- --demo to refill it)
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import env from '../config/env.js';
import Address from '../models/Address.js';
import Banner from '../models/Banner.js';
import Brand from '../models/Brand.js';
import Cart from '../models/Cart.js';
import Category from '../models/Category.js';
import Inquiry from '../models/Inquiry.js';
import InventoryLog from '../models/InventoryLog.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Review from '../models/Review.js';
import StoreSettings from '../models/StoreSettings.js';
import User from '../models/User.js';
import Wishlist from '../models/Wishlist.js';
import { calculateTotals } from '../services/cartService.js';
import { refreshRating } from '../services/reviewService.js';
import { removeUnusedImages, storeImage } from '../services/storageService.js';
import { createOrderNumber, slugify } from '../utils/helpers.js';
import * as data from './catalog.js';

const reset = process.argv.includes('--reset');
const demo = process.argv.includes('--demo');
const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'assets');

if (env.isProduction && (reset || demo)) {
  console.error('Refusing to run with --reset or --demo while NODE_ENV is production.');
  process.exit(1);
}
await connectDB();
try {
  if (reset) {
    const images = [
      ...await Product.distinct('images.url'), ...await Order.distinct('items.image'), ...await Category.distinct('image'), ...await Brand.distinct('logo'),
      ...await Banner.distinct('image'), ...await StoreSettings.distinct('logo'), ...await StoreSettings.distinct('favicon'),
    ];
    await Promise.all([Address, Banner, Brand, Cart, Category, Inquiry, InventoryLog, Order, Product, Review, StoreSettings, Wishlist].map((M) => M.deleteMany({})));
    await User.deleteMany({ role: 'customer' });
    await removeUnusedImages(images);
    console.log('Store data deleted. Administrators were kept.');
  }
  if (!reset || demo) await seed();
} finally {
  await disconnectDB();
}

async function seed() {
  if (await Product.exists({})) {
    console.log('The database already contains products, so nothing was added. Use "npm run seed:reset" to start over.');
    return;
  }
  const stored = new Map();
  const image = async (name) => {
    if (!stored.has(name)) stored.set(name, await storeImage(await fs.readFile(path.join(ASSETS, `${name}.webp`))));
    return stored.get(name);
  };
  const minor = (amount) => amount * 100;

  await StoreSettings.deleteMany({});
  await StoreSettings.create({ ...data.settings, shippingFlatRate: minor(data.settings.shippingFlatRate), freeShippingThreshold: minor(data.settings.freeShippingThreshold) });
  const brands = new Map((await Brand.insertMany(data.brands.map((name) => ({ name, slug: slugify(name) })))).map((b) => [b.name, b]));
  const categories = new Map();
  for (const [i, category] of data.categories.entries()) {
    categories.set(category.name, await Category.create({ ...category, slug: slugify(category.name), image: await image(category.image), displayOrder: i + 1 }));
  }
  for (const [i, banner] of data.banners.entries()) await Banner.create({ ...banner, image: await image(banner.image), displayOrder: i + 1 });

  const products = [];
  for (const [i, p] of data.products.entries()) {
    const category = categories.get(p.category);
    const createdAt = new Date(Date.now() - (i + 1) * 36 * 36e5 - (demo ? 100 * 864e5 : 0));
    products.push(await Product.create({
      name: p.name, slug: slugify(p.name), sku: p.sku, modelNumber: p.model, brand: brands.get(p.brand), category,
      shortDescription: p.short, description: p.text, price: minor(p.price), discountPrice: p.discount ? minor(p.discount) : null, stock: p.stock,
      lowStockThreshold: 3, condition: p.condition ?? 'new', warranty: p.warranty, isFeatured: Boolean(p.featured), createdAt,
      deliveryInfo: category.group === 'photocopiers' ? 'Delivered and set up at your office. We confirm a delivery time by phone.' : 'Sent by courier after we confirm your order.',
      specifications: category.specTemplate.map((label, n) => ({ label, value: p.specs[n] })).filter((s) => s.value),
      images: [{ url: await image(p.image), alt: p.name }, { url: await image(`${p.image}-b`), alt: `${p.name}, second view` }],
    }));
  }
  await InventoryLog.insertMany(products.filter((p) => p.stock).map((p) => ({ product: p._id, productName: p.name, type: 'initial', change: p.stock, previousStock: 0, newStock: p.stock, reason: 'Opening stock', createdAt: p.createdAt })));
  console.log(`Added ${brands.size} brands, ${categories.size} categories, ${products.length} products and ${data.banners.length} banners.`);
  if (demo) await seedDemo(products);
}

/** Repeatable pseudo-random numbers, so the demo data looks the same every time. */
function randomSource(seed) {
  let state = seed;
  return (max) => { state = (state * 1664525 + 1013904223) % 4294967296; return Math.floor((state / 4294967296) * max); };
}

async function seedDemo(products) {
  const random = randomSource(42);
  const settings = await StoreSettings.current();
  // Nobody can sign in to these accounts: the password is random and never shown.
  const passwordHash = await User.hashPassword(crypto.randomBytes(24).toString('hex'));
  const people = [['Demo Customer One', 'Lahore', '54000'], ['Demo Customer Two', 'Karachi', '74000'], ['Demo Customer Three', 'Islamabad', '44000'], ['Demo Customer Four', 'Faisalabad', '38000'], ['Demo Customer Five', 'Multan', '60000'], ['Demo Customer Six', 'Rawalpindi', '46000']];
  const customers = [];
  for (const [i, [name, city, postalCode]] of people.entries()) {
    const user = await User.create({ name, email: `demo${i + 1}@customers.example`, phone: `+92 000 000000${i + 1}`, passwordHash, createdAt: new Date(Date.now() - (95 - i * 14) * 864e5) });
    customers.push({ user, address: { fullName: name, email: user.email, phone: user.phone, address: `Office ${i + 1}, Demo Street`, city, postalCode } });
  }
  const flow = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];
  const sold = new Map();
  for (let i = 0; i < 44; i += 1) {
    const age = Math.round(88 * (1 - i / 43) ** 1.15 * 10) / 10 + 0.1;
    const createdAt = new Date(Date.now() - age * 864e5);
    const eligible = customers.filter((c) => c.user.createdAt < createdAt);
    const { user, address } = eligible[random(eligible.length)];
    const lines = new Map();
    for (let n = 0; n <= random(3); n += 1) {
      const product = products[random(products.length)];
      if (product.effectivePrice < 90000000 || random(3) === 0) lines.set(product.id, { product, quantity: product.effectivePrice < 6000000 ? 1 + random(3) : 1 });
    }
    if (!lines.size) lines.set(products[9].id, { product: products[9], quantity: 1 });
    const orderStatus = i % 13 === 7 ? 'cancelled' : flow[age > 9 ? 4 : age > 5 ? 3 : age > 3 ? 2 : age > 1.5 ? 1 : 0];
    const steps = orderStatus === 'cancelled' ? ['pending', 'cancelled'] : flow.slice(0, flow.indexOf(orderStatus) + 1);
    const items = [...lines.values()];
    const paymentMethod = random(3) ? 'cod' : 'bank_transfer';
    const paid = orderStatus === 'delivered' || (paymentMethod === 'bank_transfer' && ['confirmed', 'processing', 'shipped'].includes(orderStatus));
    if (orderStatus !== 'cancelled') items.forEach(({ product, quantity }) => sold.set(product.id, (sold.get(product.id) ?? 0) + quantity));
    const order = await Order.create({
      orderNumber: createOrderNumber(createdAt), user, shippingAddress: address, currency: settings.currency, ...calculateTotals(items, settings), paymentMethod,
      paymentStatus: paid ? 'paid' : 'pending', orderStatus, createdAt,
      items: items.map(({ product, quantity }) => ({ product, name: product.name, slug: product.slug, sku: product.sku, modelNumber: product.modelNumber, image: product.images[0].url, listPrice: product.price, unitPrice: product.effectivePrice, quantity, lineTotal: product.effectivePrice * quantity })),
      statusHistory: steps.map((status, n) => ({ status, note: n ? '' : 'Order placed', at: new Date(createdAt.getTime() + n * 20 * 36e5) })),
    });
    if (orderStatus === 'delivered' && i % 3 === 0) {
      const product = items[0].product._id;
      if (!(await Review.exists({ product, user }))) {
        const [rating, title, comment] = [[5, 'Does the job well', 'Demo review: setup was quick and print quality is clean.'], [4, 'Good value', 'Demo review: works as described. Delivery took an extra day.'], [5, 'Reliable', 'Demo review: in daily use with no paper jams so far.']][random(3)];
        await Review.create({ product, user, order, rating, title, comment, status: i % 9 === 0 ? 'pending' : 'approved', createdAt: new Date(createdAt.getTime() + 6 * 864e5) });
        await refreshRating(product);
      }
    }
  }
  for (const [id, soldCount] of sold) await Product.updateOne({ _id: id }, { soldCount });
  console.log('Added 6 demo customers and 44 demo orders. Remove them with "npm run seed:reset" before going live.');
}
