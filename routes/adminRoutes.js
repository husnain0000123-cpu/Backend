import { Router } from 'express';
import * as admin from '../controllers/adminController.js';
import * as banners from '../controllers/bannerController.js';
import * as brands from '../controllers/brandController.js';
import * as categories from '../controllers/categoryController.js';
import * as inquiries from '../controllers/inquiryController.js';
import * as orders from '../controllers/orderController.js';
import * as products from '../controllers/productController.js';
import * as reviews from '../controllers/reviewController.js';
import * as settings from '../controllers/settingsController.js';
import { requireAdmin } from '../middleware/auth.js';
import { uploadImages } from '../middleware/upload.js';
import validate from '../middleware/validate.js';
import * as schema from '../validators/admin.js';
import { adminProductList } from '../validators/catalog.js';
import { idParams } from '../validators/common.js';
import * as orderSchema from '../validators/orders.js';

const params = idParams;
export default Router()
  .use(requireAdmin)
  .get('/analytics/overview', admin.overview)
  .get('/analytics/sales', validate({ query: schema.sales }), admin.sales)
  .get('/analytics/products', admin.productStats)
  .post('/uploads', uploadImages, admin.upload)
  .get('/products', validate({ query: adminProductList }), products.listAdminProducts)
  .get('/products/:id', validate({ params }), products.getAdminProduct)
  .patch('/products/:id/status', validate({ params, body: schema.activeFlag }), products.setProductStatus)
  .get('/categories', categories.listAdminCategories)
  .get('/brands', brands.listAdminBrands)
  .get('/banners', banners.listAdminBanners)
  .patch('/banners/:id/status', validate({ params, body: schema.activeFlag }), banners.setBannerStatus)
  .get('/orders', validate({ query: orderSchema.adminOrders }), orders.listOrders)
  .get('/orders/:id', validate({ params }), orders.getOrder)
  .put('/orders/:id/status', validate({ params, body: orderSchema.orderStatus }), orders.updateStatus)
  .put('/orders/:id/payment', validate({ params, body: orderSchema.paymentStatus }), orders.updatePayment)
  .post('/orders/:id/notes', validate({ params, body: orderSchema.orderNote }), orders.addNote)
  .get('/customers', validate({ query: schema.customers }), admin.listCustomers)
  .get('/customers/:id', validate({ params }), admin.getCustomer)
  .patch('/customers/:id/status', validate({ params, body: schema.activeFlag }), admin.setCustomerStatus)
  .get('/inventory', validate({ query: schema.inventoryList }), admin.listInventory)
  .get('/inventory/logs', validate({ query: schema.inventoryLogs }), admin.listInventoryLogs)
  .put('/inventory/:productId', validate({ params: orderSchema.productParams, body: schema.stockChange }), admin.updateInventory)
  .get('/reviews', validate({ query: schema.reviewList }), reviews.listReviews)
  .patch('/reviews/:id/status', validate({ params, body: schema.reviewStatus }), reviews.setReviewStatus)
  .delete('/reviews/:id', validate({ params }), reviews.deleteReview)
  .get('/inquiries', validate({ query: schema.inquiryList }), inquiries.listInquiries)
  .patch('/inquiries/:id', validate({ params, body: schema.inquiryUpdate }), inquiries.updateInquiry)
  .delete('/inquiries/:id', validate({ params }), inquiries.deleteInquiry)
  .get('/settings', settings.adminSettings)
  .put('/settings', validate({ body: schema.settings }), settings.updateSettings);
