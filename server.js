import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import env from './config/env.js';

try {
  await connectDB();
} catch (error) {
  console.error(`Could not connect to MongoDB: ${error.message}\nCheck MONGODB_URI, or run "npm run db" in another terminal for a local database.`);
  process.exit(1);
}
const server = app.listen(env.port, (error) => {
  if (error) {
    console.error(`Could not start on port ${env.port}: ${error.message}`);
    process.exit(1);
  }
  console.log(`API running on http://localhost:${env.port}/api`);
});

const shutdown = () => server.close(async () => { await disconnectDB(); process.exit(0); });
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
