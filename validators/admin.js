import { z } from 'zod';
import { blank, email, httpsUrl, objectId, optionalImageUrl, pageQuery, phone, requiredText, search, text } from './common.js';

export const customers = z.object({ ...pageQuery, search, status: blank(z.enum(['active', 'inactive'])) });
export const activeFlag = z.object({ isActive: z.boolean() });
export const inventoryList = z.object({ ...pageQuery, search, status: blank(z.enum(['in_stock', 'low_stock', 'out_of_stock'])) });
export const inventoryLogs = z.object({ ...pageQuery, product: blank(objectId), type: blank(z.enum(['initial', 'sale', 'cancellation', 'adjustment'])) });
export const stockChange = z.object({
  mode: z.enum(['set', 'adjust']), quantity: z.number({ error: 'Enter a quantity.' }).int('Enter a whole number.').min(-1_000_000).max(1_000_000),
  reason: requiredText(300, 'Reason'),
}).refine((v) => v.mode === 'adjust' || v.quantity >= 0, { path: ['quantity'], message: 'Stock cannot be negative.' });
export const reviewList = z.object({ ...pageQuery, status: blank(z.enum(['pending', 'approved', 'rejected'])) });
export const reviewStatus = z.object({ status: z.enum(['approved', 'rejected']) });
export const sales = z.object({ days: z.coerce.number().pipe(z.union([z.literal(7), z.literal(30), z.literal(90)])).catch(30) });

export const inquiryList = z.object({ ...pageQuery, search, type: blank(z.enum(['quote', 'contact'])), status: blank(z.enum(['new', 'in_progress', 'closed'])) });
export const inquiryUpdate = z.object({ status: z.enum(['new', 'in_progress', 'closed']), adminNote: text(2000).default('') });
const person = { name: requiredText(80, 'Name'), email, company: text(120).default('') };
export const quote = z.object({ ...person, phone, product: blank(objectId), quantity: z.number().int().min(1).max(10_000).default(1), message: text(2000).default('') });
export const contact = z.object({ ...person, phone: z.union([z.literal(''), phone]).default(''), subject: requiredText(160, 'Subject'), message: requiredText(3000, 'Message') });

const currency = z.string().trim().toUpperCase().refine((v) => Intl.supportedValuesOf('currency').includes(v), 'Use a three-letter currency code such as PKR.');
const amount = z.number().int().min(0).max(1_000_000_000);
export const settings = z.object({
  storeName: requiredText(80, 'Website name'), ownerName: text(80), tagline: text(160), logo: optionalImageUrl, favicon: optionalImageUrl,
  contactEmail: z.union([z.literal(''), email]), phone: z.union([z.literal(''), phone]),
  whatsapp: z.union([z.literal(''), z.string().trim().regex(/^\+?\d{8,15}$/, 'Use the international format, digits only, such as +923001234567.')]),
  address: text(300), businessHours: text(160),
  socialLinks: z.object({ facebook: httpsUrl, instagram: httpsUrl, linkedin: httpsUrl, youtube: httpsUrl, x: httpsUrl }),
  footerText: text(500), aboutText: text(5000), currency, shippingFlatRate: amount, freeShippingThreshold: amount, bankDetails: text(1000),
  policies: z.object({ shipping: text(8000), returns: text(8000), warranty: text(8000), privacy: text(8000), terms: text(8000) }),
}).partial();
