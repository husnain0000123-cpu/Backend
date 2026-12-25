import { Router } from 'express';
import * as banners from '../controllers/bannerController.js';
import * as brands from '../controllers/brandController.js';
import * as categories from '../controllers/categoryController.js';
import * as products from '../controllers/productController.js';
import * as reviews from '../controllers/reviewController.js';
import { optionalAuth, requireAdmin, requireAuth } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import * as schema from '../validators/catalog.js';
import { idParams } from '../validators/common.js';
import { myOrders as reviewPage, productParams } from '../validators/orders.js';

export const productRoutes = Router()
  .get('/', validate({ query: schema.productList }), products.listProducts)
  .get('/:id', products.getProduct)
  .get('/:id/related', products.getRelated)
  .get('/:productId/reviews', optionalAuth, validate({ params: productParams, query: reviewPage }), reviews.listProductReviews)
  .post('/:productId/reviews', requireAuth, validate({ params: productParams, body: schema.review }), reviews.createReview)
  .post('/', requireAdmin, validate({ body: schema.product }), products.createProduct)
  .put('/:id', requireAdmin, validate({ params: idParams, body: schema.product }), products.updateProduct)
  .delete('/:id', requireAdmin, validate({ params: idParams }), products.deleteProduct);

export const categoryRoutes = Router()
  .get('/', categories.listCategories)
  .post('/', requireAdmin, validate({ body: schema.category }), categories.createCategory)
  .put('/:id', requireAdmin, validate({ params: idParams, body: schema.category }), categories.updateCategory)
  .delete('/:id', requireAdmin, validate({ params: idParams, query: schema.deleteCategory }), categories.deleteCategory);

export const brandRoutes = Router()
  .get('/', brands.listBrands)
  .post('/', requireAdmin, validate({ body: schema.brand }), brands.createBrand)
  .put('/:id', requireAdmin, validate({ params: idParams, body: schema.brand }), brands.updateBrand)
  .delete('/:id', requireAdmin, validate({ params: idParams }), brands.deleteBrand);

export const bannerRoutes = Router()
  .get('/', banners.listBanners)
  .post('/', requireAdmin, validate({ body: schema.banner }), banners.createBanner)
  .put('/:id', requireAdmin, validate({ params: idParams, body: schema.banner }), banners.updateBanner)
  .delete('/:id', requireAdmin, validate({ params: idParams }), banners.deleteBanner);
