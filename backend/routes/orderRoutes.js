import { Router } from 'express';
import * as orderController from '../controllers/orderController.js';
import { requireAuth } from '../middleware/auth.js';
import { checkoutRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.post('/checkout/preview', requireAuth, orderController.previewCheckout);
router.post('/', requireAuth, checkoutRateLimiter, orderController.createOrder);
router.get('/', requireAuth, orderController.listOrders);
router.get('/:orderReference', requireAuth, orderController.getOrderDetail);

export default router;
