import { Router } from 'express';
import * as categories from '../controllers/categories.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
const admin = requireRole('admin');

router.use(requireAuth);

router.get('/', categories.list);
router.post('/', admin, categories.create);
router.put('/:id', admin, categories.update);
router.delete('/:id', admin, categories.remove);

export default router;
