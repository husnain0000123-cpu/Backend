import { z } from 'zod';
import { email, phone, requiredText, text } from './common.js';

const password = z.string({ error: 'Password is required.' }).min(8, 'Use at least 8 characters.')
  .refine((v) => Buffer.byteLength(v) <= 72, 'Use at most 72 characters.')
  .refine((v) => /[a-z]/i.test(v) && /\d/.test(v), 'Include at least one letter and one number.');

export const register = z.object({ name: requiredText(80, 'Name'), email, phone: z.union([z.literal(''), phone]).default(''), password });
export const login = z.object({ email, password: z.string({ error: 'Password is required.' }).min(1, 'Password is required.').max(200) });
export const profile = z.object({ name: requiredText(80, 'Name'), phone: z.union([z.literal(''), phone]).default('') });
export const changeEmail = z.object({ email, currentPassword: z.string({ error: 'Enter your current password.' }).min(1, 'Enter your current password.').max(200) });
export const changePassword = z.object({ currentPassword: z.string().min(1, 'Enter your current password.').max(200), newPassword: password });
export const address = z.object({
  label: text(40).default('Office'), fullName: requiredText(80, 'Name'), phone, address: requiredText(300, 'Address'),
  city: requiredText(80, 'City'), postalCode: requiredText(20, 'Postal code'), isDefault: z.boolean().default(false),
});
