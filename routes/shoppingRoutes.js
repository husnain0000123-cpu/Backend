import { Router } from 'express';
import * as cart from '../controllers/cartController.js';
import * as inquiries from '../controllers/inquiryController.js';
import * as orders from '../controllers/orderController.js';
import * as push from '../controllers/pushController.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { inquiryLimiter, pushTestLimiter } from '../middleware/rateLimit.js';
import validate from '../middleware/validate.js';
import * as admin from '../validators/admin.js';
import { idParams } from '../validators/common.js';
import * as schema from '../validators/orders.js';
import * as pushSchema from '../validators/push.js';

export const cartRoutes = Router()
  .post('/preview', validate({ body: schema.cartLines }), cart.previewCart)
  .use(requireAuth)
  .get('/', cart.viewCart)
  .post('/items', validate({ body: schema.cartLine }), cart.addToCart)
  .post('/merge', validate({ body: schema.cartLines }), cart.mergeCart)
  .put('/items/:productId', validate({ params: schema.productParams, body: schema.cartQuantity }), cart.setQuantity)
  .delete('/items/:productId', validate({ params: schema.productParams }), cart.removeFromCart);

export const orderRoutes = Router()
  .use(requireAuth)
  .post('/', validate({ body: schema.createOrder }), orders.createOrder)
  .get('/my-orders', validate({ query: schema.myOrders }), orders.myOrders)
  .get('/:id', validate({ params: idParams }), orders.getMyOrder)
  .post('/:id/cancel', validate({ params: idParams }), orders.cancelMyOrder);

export const pushRoutes = Router()
  .get('/key', push.getServerKey)
  .use(requireAuth)
  .post('/subscribe', validate({ body: pushSchema.subscription }), push.subscribe)
  .post('/unsubscribe', validate({ body: pushSchema.unsubscribe }), push.unsubscribe)
  .post('/test', pushTestLimiter, push.sendTest);

export const inquiryRoutes = Router()
  .use(inquiryLimiter, optionalAuth)
  .post('/quote', validate({ body: admin.quote }), inquiries.createQuote)
  .post('/contact', validate({ body: admin.contact }), inquiries.createContact);
