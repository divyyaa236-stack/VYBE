import { Router } from 'express';
import * as publicController from '../controllers/publicController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/config', publicController.getPublicConfig);
router.get('/categories', publicController.listCategories);
router.get('/collections', publicController.listCollections);
router.get('/products', publicController.listProducts);
router.get('/products/:slugOrId', publicController.getProduct);
router.post('/products/:productId/reviews', requireAuth, publicController.createReview);
router.get('/looks', publicController.listLooks);
router.post('/newsletter', publicController.subscribeNewsletter);

export default router;
