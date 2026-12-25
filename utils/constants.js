export const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
export const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];
/** Add a gateway here together with its handler in services/paymentService.js. */
export const PAYMENT_METHODS = ['cod', 'bank_transfer'];
export const CONDITIONS = ['new', 'used', 'refurbished'];
export const CATEGORY_GROUPS = ['photocopiers', 'printers', 'computers', 'scanners', 'supplies', 'accessories'];
export const STATUS_TRANSITIONS = {
  pending: ['confirmed', 'processing', 'cancelled'],
  confirmed: ['processing', 'shipped', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};
/** Largest price accepted, in minor units. */
export const MAX_AMOUNT = 100_000_000_000;
