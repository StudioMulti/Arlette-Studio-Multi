import { Router } from 'express';
import * as auth from '../controllers/auth.js';
import * as account from '../controllers/account.js';
import * as passwordReset from '../controllers/passwordReset.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { rateLimit, byEmail, byUser } from '../middleware/rateLimit.js';
import { uploadImage } from '../middleware/upload.js';

const router = Router();

const MINUTES_15 = 15 * 60 * 1000;

// Each guarded route has a limit per IP (TRUST_PROXY makes that the visitor's IP) and one per account,
// so guessing one account's password stays slow even from many IPs. The per-account limit is looser:
// it also lets a stranger lock that account out for a while, so it only needs to stop mass guessing.
// Volunteer code logins have no account to count by until the code is right: per IP only.
router.post('/login',
  rateLimit({ max: 10, windowMs: MINUTES_15 }),
  rateLimit({ max: 20, windowMs: MINUTES_15, key: byEmail }),
  auth.login);
router.post('/logout', auth.logout);
router.get('/me', requireAuth, auth.me);

// Forgot password (staff): public. The forgot limit also caps how many mails one IP can trigger.
// Per email too: nobody can flood one person's inbox with reset mails.
router.post('/password/forgot',
  rateLimit({ max: 5, windowMs: MINUTES_15 }),
  rateLimit({ max: 3, windowMs: 60 * 60 * 1000, key: byEmail }),
  passwordReset.forgotPassword);
// Tokens are 256 bits: guessing is hopeless, the IP limit is enough
router.post('/password/reset', rateLimit({ max: 10, windowMs: MINUTES_15 }), passwordReset.resetPassword);

// Own account. requireAuth before multer: anonymous uploads never reach the disk.
router.put('/me', requireAuth, account.updateMe);
router.post('/me/photo', requireAuth, uploadImage, account.setMyPhoto);
router.delete('/me/photo', requireAuth, account.removeMyPhoto);
// Both check the current password: limited like login, per IP and per user (one limit shared by the two)
const passwordLimit = [
  rateLimit({ max: 10, windowMs: MINUTES_15 }),
  rateLimit({ max: 10, windowMs: MINUTES_15, key: byUser }),
];
router.put('/me/email', requireRole('admin', 'technieker'), passwordLimit, account.updateMyEmail);
router.put('/me/password', requireRole('admin', 'technieker'), passwordLimit, account.updateMyPassword);

export default router;
