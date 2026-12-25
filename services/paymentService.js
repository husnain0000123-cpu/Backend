/**
 * Payment methods. Both current methods are settled offline, so an order starts with payment pending.
 * To add an online gateway: add its key to PAYMENT_METHODS, give it an entry here whose `begin`
 * creates the payment with the provider and returns what the browser needs (for example
 * `{ redirectUrl }`), and mark the order paid only from the provider's signed webhook.
 */
export const paymentMethods = {
  cod: { label: 'Cash on delivery', begin: async () => null, paidOnDelivery: true },
  bank_transfer: { label: 'Bank transfer', begin: async () => null, paidOnDelivery: false },
};
