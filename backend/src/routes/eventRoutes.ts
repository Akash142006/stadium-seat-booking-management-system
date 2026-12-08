import { Router } from 'express';
import { z } from 'zod';
import * as eventController from '../controllers/eventController';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createEventSchema,
  listEventsQuerySchema,
  updateEventSchema,
} from '../validators/eventValidators';

const router = Router();
const uuidParam = z.object({ id: z.string().uuid() });

router.get('/', validate({ query: listEventsQuerySchema }), eventController.listEvents);
router.get('/:id', eventController.getEvent);
router.post(
  '/',
  requireAuth,
  requireAdmin,
  validate({ body: createEventSchema }),
  eventController.createEvent
);
router.put(
  '/:id',
  requireAuth,
  requireAdmin,
  validate({ params: uuidParam, body: updateEventSchema }),
  eventController.updateEvent
);
router.delete(
  '/:id',
  requireAuth,
  requireAdmin,
  validate({ params: uuidParam }),
  eventController.deleteEvent
);

export default router;
