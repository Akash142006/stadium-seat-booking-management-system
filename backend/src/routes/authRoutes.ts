import { Router } from 'express';
import * as authController from '../controllers/authController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validators/authValidators';

const router = Router();

router.post('/register', validate({ body: registerSchema }), authController.register);
router.post('/login', validate({ body: loginSchema }), authController.login);
router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.me);
router.patch(
  '/me',
  requireAuth,
  validate({ body: updateProfileSchema }),
  authController.updateProfile
);

export default router;
