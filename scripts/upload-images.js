/** Copies the pictures in the uploads folder to the database, for hosts without a permanent disk. Safe to run again. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { connectDB, disconnectDB } from '../config/db.js';
import StoredImage from '../models/StoredImage.js';
import { UPLOAD_DIR } from '../services/storageService.js';

await connectDB();
let added = 0;
const names = (await fs.readdir(UPLOAD_DIR)).filter((name) => name.endsWith('.webp'));
for (const name of names) {
  const data = await fs.readFile(path.join(UPLOAD_DIR, name));
  const result = await StoredImage.updateOne({ _id: name }, { $setOnInsert: { data } }, { upsert: true });
  added += result.upsertedCount;
}
console.log(`${added} pictures copied, ${names.length - added} were already in the database.`);
await disconnectDB();
