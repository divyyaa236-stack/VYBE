import { Router } from 'express';
import * as authController from '../controllers/authController.js';
import { authRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.post('/register', authRateLimiter, authController.register);
router.post('/login', authRateLimiter, authController.login);
router.post('/recover', authRateLimiter, authController.recoverPassword);
router.post('/update-password', authRateLimiter, authController.updatePassword);
router.get('/session', authController.getSession);

export default router;
