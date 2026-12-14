import { Router } from 'express';
import * as admin from '../controllers/admin.js';
import * as admins from '../controllers/admins.js';
import * as mailTemplates from '../controllers/mailTemplates.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
const isAdmin = requireRole('admin');
const isStaff = requireRole('admin', 'technieker');

router.get('/theme', admin.getTheme);
router.put('/theme', isAdmin, admin.updateTheme);
router.get('/settings', requireAuth, admin.getSettings);
router.get('/settings/below-minimum-price', isAdmin, admin.belowMinimumPrice);
router.get('/settings/rentals-over-term', isAdmin, admin.rentalsOverTerm);
router.put('/settings', isAdmin, admin.updateSettings);
router.post('/settings/minimum-price/checked', isAdmin, admin.confirmMinimumPrice);
router.get('/promises', requireAuth, admin.getPromises);
router.put('/promises', isAdmin, admin.updatePromises);
router.get('/promises/icon', requireAuth, admin.getPromiseIcon);
router.put('/promises/icon', isAdmin, admin.updatePromiseIcon);
router.delete('/promises/icon', isAdmin, admin.resetPromiseIcon);
router.get('/mail-templates', isAdmin, mailTemplates.list);
router.put('/mail-templates/:key', isAdmin, mailTemplates.update);
router.delete('/mail-templates/:key', isAdmin, mailTemplates.reset);
router.get('/dashboard', isStaff, admin.dashboard);
router.get('/admins', isAdmin, admins.list);
router.post('/admins', isAdmin, admins.create);
router.put('/admins/:id', isAdmin, admins.update);
router.delete('/admins/:id', isAdmin, admins.remove);

export default router;
