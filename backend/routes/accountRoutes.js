import { Router } from 'express';
import * as accountController from '../controllers/accountController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/profile', accountController.getProfile);
router.patch('/profile', accountController.updateProfile);
router.get('/addresses', accountController.listAddresses);
router.post('/addresses', accountController.createAddress);
router.patch('/addresses/:addressId', accountController.updateAddress);
router.delete('/addresses/:addressId', accountController.deleteAddress);

export default router;
