import path from 'node:path';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import env from './config/env.js';
import { publicSettings } from './controllers/settingsController.js';
import { csrfProtection } from './middleware/csrf.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { apiLimiter } from './middleware/rateLimit.js';
import adminRoutes from './routes/adminRoutes.js';
import { accountRoutes, authRoutes } from './routes/authRoutes.js';
import { bannerRoutes, brandRoutes, categoryRoutes, productRoutes } from './routes/catalogRoutes.js';
import { cartRoutes, inquiryRoutes, orderRoutes, pushRoutes } from './routes/shoppingRoutes.js';
import { sendStoredImage, UPLOAD_DIR } from './services/storageService.js';

const app = express();
app.set('trust proxy', env.trustProxy);
app.use(helmet({
  contentSecurityPolicy: { directives: { 'img-src': ["'self'", 'data:', 'blob:', 'https:'], ...(!env.isProduction && { 'upgrade-insecure-requests': null }) } },
}));
app.use(compression());
if (!env.isTest) app.use(morgan(env.isProduction ? 'combined' : 'dev'));

app.use('/uploads', helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }), express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true, index: false, dotfiles: 'deny' }));
app.get('/uploads/:name', sendStoredImage);

app.use('/api', cors({ origin: env.clientOrigins, credentials: true, allowedHeaders: ['Content-Type', 'X-CSRF-Token'] }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api', apiLimiter, cookieParser(), csrfProtection, express.json({ limit: '200kb' }));
app.use('/api/auth', authRoutes);
app.use('/api/account', accountRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/brands', brandRoutes);
app.use('/api/banners', bannerRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/inquiries', inquiryRoutes);
app.use('/api/push', pushRoutes);
app.get('/api/settings', publicSettings);
app.use('/api/admin', adminRoutes);
app.use('/api', notFoundHandler);

// Optional single-server deployment: serve the built frontend from the same origin.
if (env.serveFrontend) {
  const dist = path.join(import.meta.dirname, '..', 'frontend', 'dist');
  app.use(express.static(dist, { maxAge: '1y', index: false, setHeaders: (res, file) => { if (!file.includes('assets')) res.set('Cache-Control', 'no-cache'); } }));
  app.get('/{*path}', (_req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(dist, 'index.html')));
}
app.use(notFoundHandler);
app.use(errorHandler);
export default app;
