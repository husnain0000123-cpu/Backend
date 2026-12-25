import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import * as account from '../controllers/accountController.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { issueCsrfToken } from '../middleware/csrf.js';
import { loginLimiter, passwordLimiter, registerLimiter } from '../middleware/rateLimit.js';
import validate from '../middleware/validate.js';
import * as schema from '../validators/auth.js';
import { idParams } from '../validators/common.js';
import { productParams } from '../validators/orders.js';

export const authRoutes = Router()
  .get('/csrf', issueCsrfToken)
  .post('/register', registerLimiter, validate({ body: schema.register }), auth.register)
  .post('/login', loginLimiter, validate({ body: schema.login }), auth.login)
  .post('/admin/login', loginLimiter, validate({ body: schema.login }), auth.adminLogin)
  .post('/logout', auth.logout)
  .get('/me', optionalAuth, auth.me)
  .put('/profile', requireAuth, validate({ body: schema.profile }), auth.updateProfile)
  .put('/email', requireAuth, passwordLimiter, validate({ body: schema.changeEmail }), auth.changeEmail)
  .put('/password', requireAuth, passwordLimiter, validate({ body: schema.changePassword }), auth.changePassword);

export const accountRoutes = Router()
  .use(requireAuth)
  .get('/addresses', account.listAddresses)
  .post('/addresses', validate({ body: schema.address }), account.createAddress)
  .put('/addresses/:id', validate({ params: idParams, body: schema.address }), account.updateAddress)
  .delete('/addresses/:id', validate({ params: idParams }), account.deleteAddress)
  .get('/wishlist', account.viewWishlist)
  .post('/wishlist/:productId', validate({ params: productParams }), account.addToWishlist)
  .delete('/wishlist/:productId', validate({ params: productParams }), account.removeFromWishlist);
