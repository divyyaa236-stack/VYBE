import { Router } from 'express';
import multer from 'multer';
import * as adminController from '../controllers/adminController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/adminAuth.js';
import { AppError } from '../middleware/errorHandler.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.mimetype)) {
      cb(new AppError(400, 'INVALID_FILE_TYPE', 'Only JPEG, PNG, WebP, or AVIF images are permitted.'));
      return;
    }
    cb(null, true);
  },
});

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/overview', adminController.getOverview);
router.get('/products', adminController.listProducts);
router.post('/products', adminController.createProduct);
router.patch('/products/:productId', adminController.updateProduct);
router.delete('/products/:productId', adminController.deleteProduct);
router.post('/products/:productId/variants', adminController.upsertVariant);
router.patch('/inventory/:variantId', adminController.updateInventory);
router.post('/products/:productId/images', upload.single('image'), adminController.uploadProductImage);
router.patch('/products/:productId/images/reorder', adminController.reorderImages);

router.get('/orders', adminController.listOrders);
router.patch('/orders/:orderId', adminController.updateOrderStatus);

router.get('/coupons', adminController.listCoupons);
router.post('/coupons', adminController.createCoupon);

router.get('/taxonomy', adminController.listTaxonomy);
router.post('/categories', adminController.createCategory);
router.post('/collections', adminController.createCollection);

router.get('/customers', adminController.listCustomers);

export default router;
