const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { optionalAuth, requireShopAdmin, rateLimit } = require('../middleware/shopAuth');
const c = require('../controllers/shop.controller');

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.get('/shop/catalog', c.catalog);
router.post('/shop/checkout', rateLimit(10, 60000), optionalAuth, wrap(c.createCheckout));
router.get('/shop/checkout-status', wrap(c.checkoutStatus));

router.get('/shop/orders', authenticate, wrap(c.listOrders));
router.post('/shop/orders/:id/cancel', authenticate, wrap(c.cancelOrder));
router.post('/shop/orders/:id/return', authenticate, wrap(c.requestReturn));

router.get('/billing/status', authenticate, wrap(c.billingStatus));
router.post('/billing/cancel', authenticate, wrap(c.cancelSubscription));
router.post('/billing/resume', authenticate, wrap(c.resumeSubscription));
router.post('/billing/portal', authenticate, wrap(c.billingPortal));

router.use('/shop/admin', authenticate, wrap(requireShopAdmin));
router.get('/shop/admin/orders', wrap(c.adminOrders));
router.patch('/shop/admin/orders/:id/ship', wrap(c.adminShip));
router.patch('/shop/admin/orders/:id/deliver', wrap(c.adminDeliver));
router.post('/shop/admin/orders/:id/refund', wrap(c.adminRefund));
router.get('/shop/admin/returns', wrap(c.adminReturns));
router.post('/shop/admin/returns/:id/resolve', wrap(c.adminResolveReturn));
router.post('/shop/admin/test-email', wrap(c.adminTestEmail));

module.exports = router;