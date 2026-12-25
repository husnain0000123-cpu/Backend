import crypto from 'node:crypto';

export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const slugify = (text) => text.toString().normalize('NFKD').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90) || 'item';

/** Returns a slug that no other document of this model uses. */
export async function uniqueSlug(Model, text, excludeId) {
  const base = slugify(text);
  let slug = base;
  for (let n = 2; await Model.exists({ slug, _id: { $ne: excludeId } }); n += 1) slug = `${base}-${n}`;
  return slug;
}

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export function createOrderNumber(date = new Date()) {
  const stamp = date.toISOString().slice(2, 10).replaceAll('-', '');
  const suffix = Array.from({ length: 6 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
  return `ORD-${stamp}-${suffix}`;
}

/** Runs a list query and its count together and returns a uniform page object. */
export async function paginate(query, countPromise, { page, limit }) {
  const [items, total] = await Promise.all([query.skip((page - 1) * limit).limit(limit), countPromise]);
  return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

/** Matches every search word against at least one of the given fields. */
export const searchFilter = (text, fields) => ({
  $and: text.split(/\s+/).filter(Boolean).slice(0, 8).map((word) => ({
    $or: fields.map((field) => ({ [field]: { $regex: escapeRegex(word), $options: 'i' } })),
  })),
});

/** The moment a calendar day (YYYY-MM-DD) starts in the given time zone. */
export function startOfDay(day, timeZone, addDays = 0) {
  const utc = Date.parse(`${day}T00:00:00Z`) + addDays * 864e5;
  const local = Date.parse(`${new Date(utc).toLocaleString('sv-SE', { timeZone }).replace(' ', 'T')}Z`);
  return new Date(utc - (local - utc));
}
