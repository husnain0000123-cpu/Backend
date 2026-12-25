import { z } from 'zod';
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from '../utils/constants.js';
import { blank, email, objectId, pageQuery, phone, requiredText, search, text } from './common.js';

const line = z.object({ product: objectId, quantity: z.number().int().min(1, 'Quantity must be at least 1.').max(999) });
export const cartLines = z.object({ items: z.array(line).max(100) });
export const cartLine = line;
export const cartQuantity = z.object({ quantity: line.shape.quantity });
export const productParams = z.object({ productId: objectId });

export const createOrder = z.object({
  shippingAddress: z.object({
    fullName: requiredText(80, 'Name'), email, phone, address: requiredText(300, 'Address'),
    city: requiredText(80, 'City'), postalCode: requiredText(20, 'Postal code'),
  }),
  customerNote: text(1000).default(''),
  paymentMethod: z.enum(PAYMENT_METHODS, { error: 'Choose a payment method.' }),
  // Only compared with the server's own total, never used as the price.
  expectedTotal: z.number().int().min(0),
});
export const myOrders = z.object({ ...pageQuery, limit: z.coerce.number().int().min(1).max(50).default(10) });
export const adminOrders = z.object({
  ...pageQuery, search, status: blank(z.enum(ORDER_STATUSES)), paymentStatus: blank(z.enum(PAYMENT_STATUSES)),
  paymentMethod: blank(z.enum(PAYMENT_METHODS)), from: blank(z.iso.date()), to: blank(z.iso.date()),
});
export const orderStatus = z.object({ status: z.enum(ORDER_STATUSES), note: text(500).default('') });
export const paymentStatus = z.object({ paymentStatus: z.enum(PAYMENT_STATUSES) });
export const orderNote = z.object({ text: requiredText(1000, 'Note') });
