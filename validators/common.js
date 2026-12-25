import { z } from 'zod';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier.');
export const idParams = z.object({ id: objectId });
export const text = (max, label = 'This field') => z.string().trim().max(max, `${label} must be at most ${max} characters.`);
export const requiredText = (max, label) => z.string({ error: `${label} is required.` }).trim().min(1, `${label} is required.`).max(max, `${label} must be at most ${max} characters.`);
export const email = z.string({ error: 'Email is required.' }).trim().toLowerCase().max(160).pipe(z.email('Enter a valid email address.'));
export const phone = z.string({ error: 'Phone number is required.' }).trim().regex(/^[+()\d\s-]{7,20}$/, 'Enter a valid phone number.');
export const pageQuery = { page: z.coerce.number().int().min(1).max(10_000).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) };
export const search = z.string().trim().max(100).optional();
/** Turns an empty query value (`?status=`) into undefined. */
export const blank = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

/** Files from our own storage, or a cloud image service over HTTPS. */
export const imageUrl = z.string().trim().max(600).regex(/^(\/uploads\/[\w.-]+|https:\/\/[^\s"'<>\\]+)$/, 'Upload an image or use an https:// address.');
export const optionalImageUrl = z.union([z.literal(''), imageUrl]);
/** A page on this site or an https address; rules out javascript: and protocol-relative links. */
export const linkUrl = z.union([z.literal(''), z.string().trim().max(300).regex(/^(\/(?![/\\])[^\s\\]*|https:\/\/[^\s"'<>\\]+)$/, 'Use a path such as /shop or an https:// address.')]);
export const httpsUrl = z.union([z.literal(''), z.string().trim().max(300).regex(/^https:\/\/[^\s"'<>\\]+$/, 'Use a full https:// address.')]);
