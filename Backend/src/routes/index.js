import express, { Router } from 'express';
import env from '../utils/env.js';
import { loadUser, requireAuth } from '../middleware/auth.js';
import { canSeeUpload } from '../middleware/upload.js';
import authRoutes from './auth.js';
import buggyRoutes from './buggies.js';
import brandRoutes from './brands.js';
import typeRoutes from './types.js';
import categoryRoutes from './categories.js';
import rentalRoutes from './rentals.js';
import orderRoutes from './orders.js';
import customerRoutes from './customers.js';
import volunteerRoutes from './volunteers.js';
import adminRoutes from './admin.js';
import babytheekRoutes from './babytheken.js';

const router = Router();

router.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});
router.use(loadUser);
// Images only for logged-in users
router.use('/uploads', requireAuth, canSeeUpload, express.static(env.uploads.dir));
router.use(authRoutes);
router.use('/buggies', buggyRoutes);
router.use('/brands', brandRoutes);
router.use('/buggy-types', typeRoutes);
router.use('/buggy-categories', categoryRoutes);
router.use(rentalRoutes);
router.use(orderRoutes);
router.use('/customers', customerRoutes);
router.use('/volunteers', volunteerRoutes);
router.use('/babytheken', babytheekRoutes);
router.use(adminRoutes);

export default router;
