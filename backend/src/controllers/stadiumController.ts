import { Request, Response } from 'express';
import * as stadiumService from '../services/stadiumService';
import { asyncHandler } from '../utils/asyncHandler';

export const listStadiums = asyncHandler(async (_req: Request, res: Response) => {
  const stadiums = await stadiumService.listStadiums();
  res.status(200).json({
    success: true,
    data: { stadiums, count: stadiums.length },
  });
});

export const getStadium = asyncHandler(async (req: Request, res: Response) => {
  const stadium = await stadiumService.getStadiumById(String(req.params.id));
  res.status(200).json({
    success: true,
    data: { stadium },
  });
});

export const getStadiumSeats = asyncHandler(async (req: Request, res: Response) => {
  const result = await stadiumService.getStadiumSeats({
    stadiumIdOrSlug: String(req.params.id),
    eventId: req.query.eventId as string | undefined,
    stand: req.query.stand as string | undefined,
    tier: req.query.tier as string | undefined,
    currentUserId: req.user?.id,
  });
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const createStadium = asyncHandler(async (req: Request, res: Response) => {
  const stadium = await stadiumService.createStadium(req.body, req.user!.id);
  res.status(201).json({
    success: true,
    data: { stadium },
  });
});

export const updateStadium = asyncHandler(async (req: Request, res: Response) => {
  const stadium = await stadiumService.updateStadium(
    String(req.params.id),
    req.body,
    req.user!.id
  );
  res.status(200).json({
    success: true,
    data: { stadium },
  });
});
