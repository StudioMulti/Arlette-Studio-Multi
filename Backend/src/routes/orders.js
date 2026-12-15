import { Router } from 'express';
import * as orders from '../controllers/orders.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();
const admin = requireRole('admin');

// Techniekers don't place orders (and never see prices)
router.post('/orders', requireRole('admin', 'vrijwilliger'), orders.create);

// GDPR requests of families; a technieker never gets their email
router.get('/orders/:id', admin, orders.show);
router.get('/orders/:id/export', admin, orders.exportData);
router.patch('/orders/:id', admin, orders.update);
router.delete('/orders/:id/personal-data', admin, orders.erase);

export default router;
