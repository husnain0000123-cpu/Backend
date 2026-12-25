import mongoose from 'mongoose';
import env from './env.js';

let transactionsSupported = false;

export async function connectDB(uri = env.mongoUri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 10 });
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  transactionsSupported = Boolean(hello.setName || hello.msg === 'isdbgrid');
  if (!transactionsSupported && !env.isTest) {
    console.warn('MongoDB is a standalone server: transactions are unavailable, using compensating writes instead.');
  }
}

export const disconnectDB = () => mongoose.disconnect();

/**
 * Runs work atomically. On replica sets this is a real transaction. On a standalone server the
 * callback registers undo steps through `onRollback`, which run in reverse order if it throws.
 */
export async function runAtomic(work) {
  if (transactionsSupported) {
    const session = await mongoose.startSession();
    try {
      return await session.withTransaction(() => work({ session, onRollback: () => {} }));
    } finally {
      await session.endSession();
    }
  }
  const undo = [];
  try {
    return await work({ session: null, onRollback: (fn) => undo.push(fn) });
  } catch (error) {
    for (const fn of undo.reverse()) {
      try { await fn(); } catch (undoError) { console.error('Rollback step failed:', undoError); }
    }
    throw error;
  }
}
