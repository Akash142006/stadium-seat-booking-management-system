import { Router } from 'express';
import { z } from 'zod';
import * as stadiumController from '../controllers/stadiumController';
import { optionalAuth, requireAdmin, requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createStadiumSchema,
  stadiumSeatsQuerySchema,
  updateStadiumSchema,
} from '../validators/stadiumValidators';

const router = Router();
const uuidParam = z.object({ id: z.string().uuid() });

router.get('/', stadiumController.listStadiums);
router.get('/:id', stadiumController.getStadium);
router.get(
  '/:id/seats',
  optionalAuth,
  validate({ query: stadiumSeatsQuerySchema }),
  stadiumController.getStadiumSeats
);
router.post(
  '/',
  requireAuth,
  requireAdmin,
  validate({ body: createStadiumSchema }),
  stadiumController.createStadium
);
router.put(
  '/:id',
  requireAuth,
  requireAdmin,
  validate({ params: uuidParam, body: updateStadiumSchema }),
  stadiumController.updateStadium
);

export default router;
