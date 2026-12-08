import { Router } from 'express';
import { z } from 'zod';
import * as bookingController from '../controllers/bookingController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  cancelBookingSchema,
  confirmBookingSchema,
  holdSeatsSchema,
} from '../validators/bookingValidators';

const router = Router();
const idParam = z.object({ id: z.string().uuid() });
const holdIdParam = z.object({ holdId: z.string().uuid() });

router.use(requireAuth);

router.post('/hold', validate({ body: holdSeatsSchema }), bookingController.holdSeats);
router.delete(
  '/hold/:holdId',
  validate({ params: holdIdParam }),
  bookingController.releaseHold
);
router.post(
  '/confirm',
  validate({ body: confirmBookingSchema }),
  bookingController.confirmBooking
);
router.get('/my-bookings', bookingController.getMyBookings);
router.get('/:id', validate({ params: idParam }), bookingController.getBookingById);
router.delete(
  '/:id',
  validate({ params: idParam, body: cancelBookingSchema.optional() }),
  bookingController.cancelBooking
);

export default router;
