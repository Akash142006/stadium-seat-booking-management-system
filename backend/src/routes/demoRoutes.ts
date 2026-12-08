import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import * as demoController from '../controllers/demoController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { ForbiddenError } from '../utils/errors';

const router = Router();

function requireDemoOrAdmin(req: Request, _res: Response, next: NextFunction): void {
  const user = req.user;
  if (!user) {
    next(new ForbiddenError('Authentication required'));
    return;
  }
  const isDemoAccount = env.demoMode && user.email.toLowerCase().endsWith('@stadiumx.demo');
  if (user.role !== 'admin' && !isDemoAccount) {
    next(
      new ForbiddenError(
        'Developer demo utilities are restricted to administrator or demo accounts'
      )
    );
    return;
  }
  next();
}

const raceBodySchema = z.object({
  eventId: z.string().uuid(),
  seatId: z.string().uuid(),
});

const holdParamSchema = z.object({
  holdId: z.string().uuid(),
});

router.use(requireAuth, requireDemoOrAdmin);

router.post(
  '/concurrency-test',
  validate({ body: raceBodySchema }),
  demoController.runConcurrencyRace
);

router.delete(
  '/concurrency-test/:holdId',
  validate({ params: holdParamSchema }),
  demoController.releaseDemoHold
);

export default router;
