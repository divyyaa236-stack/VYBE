import { Router } from 'express';
import * as wishlistController from '../controllers/wishlistController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/', wishlistController.getWishlist);
router.post('/items', wishlistController.addWishlistItem);
router.delete('/items/:productId', wishlistController.removeWishlistItem);
router.post('/merge', wishlistController.mergeWishlist);

export default router;
