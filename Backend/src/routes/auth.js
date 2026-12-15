import { Router } from 'express';
import * as auth from '../controllers/auth.js';
import * as account from '../controllers/account.js';
import * as passwordReset from '../controllers/passwordReset.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { uploadImage } from '../middleware/upload.js';

const router = Router();

// Email and password changes check the current password: same limit as login against guessing it
const passwordLimit = rateLimit({ max: 10, windowMs: 15 * 60 * 1000 });

router.post('/login', rateLimit({ max: 10, windowMs: 15 * 60 * 1000 }), auth.login);
router.post('/logout', auth.logout);
router.get('/me', requireAuth, auth.me);

// Forgot password (staff): public. The forgot limit also caps how many mails one IP can trigger.
router.post('/password/forgot', rateLimit({ max: 5, windowMs: 15 * 60 * 1000 }), passwordReset.forgotPassword);
router.post('/password/reset', rateLimit({ max: 10, windowMs: 15 * 60 * 1000 }), passwordReset.resetPassword);

// Own account. requireAuth before multer: anonymous uploads never reach the disk.
router.put('/me', requireAuth, account.updateMe);
router.post('/me/photo', requireAuth, uploadImage, account.setMyPhoto);
router.delete('/me/photo', requireAuth, account.removeMyPhoto);
router.put('/me/email', requireRole('admin', 'technieker'), passwordLimit, account.updateMyEmail);
router.put('/me/password', requireRole('admin', 'technieker'), passwordLimit, account.updateMyPassword);

export default router;
