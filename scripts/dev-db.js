/**
 * Starts a persistent local MongoDB for development, for machines without MongoDB installed.
 * It runs as a single-node replica set so that multi-document transactions work.
 * Data lives outside the project folder (cloud-synced folders corrupt database files).
 */
import 'dotenv/config';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const port = Number(process.env.DEV_DB_PORT || 27018);
const dbPath = process.env.DEV_DB_PATH || path.join(os.homedir(), '.photocopier-store', 'db');
fs.mkdirSync(dbPath, { recursive: true });

console.log('Starting local MongoDB (the first run downloads the MongoDB server binary)...');
const replSet = await MongoMemoryReplSet.create({
  binary: { downloadDir: path.join(os.homedir(), '.cache', 'mongodb-binaries') },
  instanceOpts: [{ port, dbPath, storageEngine: 'wiredTiger' }],
  replSet: { name: 'rs0', count: 1, storageEngine: 'wiredTiger' },
});

console.log(`MongoDB ready on mongodb://127.0.0.1:${port}/photocopier_store?replicaSet=rs0`);
console.log(`Data directory: ${dbPath}`);
console.log('Keep this terminal open. Press Ctrl+C to stop.');

const shutdown = async () => {
  await replSet.stop({ doCleanup: false });
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
