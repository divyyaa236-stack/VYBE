import { Router } from 'express';
import * as cartController from '../controllers/cartController.js';

const router = Router();

router.get('/', cartController.getCart);
router.post('/items', cartController.addItem);
router.post('/looks', cartController.addLookBundle);
router.patch('/items/:itemId', cartController.updateItem);
router.delete('/items/:itemId', cartController.removeItem);

export default router;
