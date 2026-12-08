import { Router } from 'express';
import { z } from 'zod';
import * as adminController from '../controllers/adminController';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  toggleSeatBlockSchema,
  updateUserAdminSchema,
} from '../validators/bookingValidators';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });
const seatIdParam = z.object({ seatId: z.string().uuid() });

router.use(requireAuth, requireAdmin);

router.get('/dashboard', adminController.getDashboard);
router.get('/bookings', adminController.getAllBookings);
router.get('/analytics', adminController.getAnalytics);
router.get('/users', adminController.listUsers);
router.patch(
  '/users/:id',
  validate({ params: idParam, body: updateUserAdminSchema }),
  adminController.updateUser
);
router.patch(
  '/seats/:seatId',
  validate({ params: seatIdParam, body: toggleSeatBlockSchema }),
  adminController.toggleSeatBlock
);

export default router;
