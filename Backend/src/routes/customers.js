import { Router } from 'express';
import * as customers from '../controllers/customers.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();
const admin = requireRole('admin');

// Contact details of families: admin only
router.get('/', admin, customers.list);
router.get('/:id', admin, customers.show);

export default router;
