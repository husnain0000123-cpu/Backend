import '../defaults.js';
import serverless from 'serverless-http';
import app from '../../app.js';
import { connectDB } from '../../config/db.js';

const handle = serverless(app, {
  binary: ['image/*'],
  request(req) {
    // Netlify sets this header itself, while x-forwarded-for can be invented by a visitor.
    req.ip = req.headers['x-nf-client-connection-ip'] || '0.0.0.0';
  },
});

// The connection is reused while Netlify keeps this instance running.
let connection;

export async function handler(event, context) {
  context.callbackWaitsForEmptyEventLoop = false;
  try {
    connection ??= connectDB();
    await connection;
  } catch (error) {
    connection = undefined;
    console.error('Could not connect to MongoDB:', error.message);
    return { statusCode: 503, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'The store is temporarily unavailable. Please try again soon.' }) };
  }
  return handle(event, context);
}
