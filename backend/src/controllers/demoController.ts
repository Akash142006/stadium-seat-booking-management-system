import { Request, Response } from 'express';
import * as demoService from '../services/demoService';
import { asyncHandler } from '../utils/asyncHandler';

export const runConcurrencyRace = asyncHandler(async (req: Request, res: Response) => {
  const result = await demoService.runConcurrentSeatRace({
    eventId: req.body.eventId,
    seatId: req.body.seatId,
  });
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const releaseDemoHold = asyncHandler(async (req: Request, res: Response) => {
  await demoService.releaseDemoHold(String(req.params.holdId));
  res.status(200).json({
    success: true,
    data: { message: 'Demo test hold released back to available inventory' },
  });
});
