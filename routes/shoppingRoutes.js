import { Router } from 'express';
import * as cart from '../controllers/cartController.js';
import * as inquiries from '../controllers/inquiryController.js';
import * as orders from '../controllers/orderController.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { inquiryLimiter } from '../middleware/rateLimit.js';
import validate from '../middleware/validate.js';
import * as admin from '../validators/admin.js';
import { idParams } from '../validators/common.js';
import * as schema from '../validators/orders.js';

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

export const inquiryRoutes = Router()
  .use(inquiryLimiter, optionalAuth)
  .post('/quote', validate({ body: admin.quote }), inquiries.createQuote)
  .post('/contact', validate({ body: admin.contact }), inquiries.createContact);
