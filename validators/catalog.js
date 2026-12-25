import { z } from 'zod';
import { CATEGORY_GROUPS, CONDITIONS, MAX_AMOUNT } from '../utils/constants.js';
import { blank, imageUrl, linkUrl, objectId, optionalImageUrl, pageQuery, requiredText, search, text } from './common.js';

const amount = z.number({ error: 'Enter a valid price.' }).int('Prices must be whole minor units.').min(1, 'Price must be greater than zero.').max(MAX_AMOUNT, 'Price is too large.');
const csv = z.string().max(600).transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 40)).optional();
const queryAmount = blank(z.coerce.number().int().min(0).max(MAX_AMOUNT));

export const productList = z.object({
  ...pageQuery, limit: z.coerce.number().int().min(1).max(48).default(12), search,
  category: csv, group: blank(z.enum(CATEGORY_GROUPS)), brand: csv, condition: csv,
  minPrice: queryAmount, maxPrice: queryAmount,
  availability: blank(z.enum(['in_stock', 'out_of_stock'])),
  featured: blank(z.literal('true')), onSale: blank(z.literal('true')), exclude: blank(objectId),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'popular']).catch('newest'),
});
export const adminProductList = z.object({
  ...pageQuery, search, category: blank(objectId), brand: blank(objectId),
  status: blank(z.enum(['active', 'inactive', 'featured', 'low_stock', 'out_of_stock'])),
});
export const product = z.object({
  name: requiredText(160, 'Product name'), shortDescription: text(300).default(''), description: text(8000).default(''),
  sku: requiredText(60, 'SKU').transform((v) => v.toUpperCase()), modelNumber: text(80).default(''),
  brand: z.string({ error: 'Choose a brand.' }).pipe(objectId), category: z.string({ error: 'Choose a category.' }).pipe(objectId),
  images: z.array(z.object({ url: imageUrl, alt: text(200).default('') })).min(1, 'Add at least one image.').max(10),
  price: amount, discountPrice: amount.nullable().default(null),
  stock: z.number().int('Stock must be a whole number.').min(0, 'Stock cannot be negative.').max(1_000_000).optional(),
  lowStockThreshold: z.number().int().min(0).max(100_000).default(5),
  condition: z.enum(CONDITIONS), warranty: text(300).default(''), deliveryInfo: text(500).default(''),
  specifications: z.array(z.object({ label: requiredText(80, 'Specification name'), value: requiredText(400, 'Specification value') })).max(60).default([]),
  isFeatured: z.boolean().default(false), isActive: z.boolean().default(true),
}).refine((p) => p.discountPrice === null || p.discountPrice < p.price, { path: ['discountPrice'], message: 'Discounted price must be lower than the regular price.' });

export const category = z.object({
  name: requiredText(80, 'Name'), description: text(400).default(''), image: optionalImageUrl.default(''),
  group: z.enum(CATEGORY_GROUPS), specTemplate: z.array(requiredText(80, 'Specification name')).max(40).default([]),
  displayOrder: z.number().int().min(0).max(9999).default(0), isActive: z.boolean().default(true),
});
export const deleteCategory = z.object({ reassignTo: blank(objectId) });
export const brand = z.object({
  name: requiredText(80, 'Name'), description: text(400).default(''), logo: optionalImageUrl.default(''), isActive: z.boolean().default(true),
});
const date = z.union([z.null(), z.literal('').transform(() => null), z.iso.datetime({ offset: true, error: 'Enter a valid date.' }).transform((v) => new Date(v))]).default(null);
export const banner = z.object({
  placement: z.enum(['hero', 'promo']).default('promo'), title: requiredText(120, 'Title'), subtitle: text(80).default(''),
  description: text(300).default(''), image: z.string({ error: 'Upload a banner image.' }).pipe(imageUrl),
  buttonText: text(40).default(''), buttonLink: linkUrl.default(''), secondaryButtonText: text(40).default(''), secondaryButtonLink: linkUrl.default(''),
  displayOrder: z.number().int().min(0).max(9999).default(0), isActive: z.boolean().default(true), startDate: date, endDate: date,
}).refine((b) => !b.startDate || !b.endDate || b.endDate > b.startDate, { path: ['endDate'], message: 'The expiry date must be after the start date.' })
  .refine((b) => !b.buttonText || b.buttonLink, { path: ['buttonLink'], message: 'Set where the button goes.' })
  .refine((b) => !b.secondaryButtonText || b.secondaryButtonLink, { path: ['secondaryButtonLink'], message: 'Set where the button goes.' });

export const review = z.object({ rating: z.number({ error: 'Choose a rating.' }).int().min(1, 'Choose a rating.').max(5), title: text(120).default(''), comment: requiredText(2000, 'Review') });
