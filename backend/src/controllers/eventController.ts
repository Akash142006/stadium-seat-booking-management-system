import { Request, Response } from 'express';
import * as eventService from '../services/eventService';
import { asyncHandler } from '../utils/asyncHandler';

export const listEvents = asyncHandler(async (req: Request, res: Response) => {
  const events = await eventService.listEvents(
    req.query as Record<string, string | undefined>
  );
  res.status(200).json({
    success: true,
    data: { events, count: events.length },
  });
});

export const getEvent = asyncHandler(async (req: Request, res: Response) => {
  const event = await eventService.getEventById(String(req.params.id));
  res.status(200).json({
    success: true,
    data: { event },
  });
});

export const createEvent = asyncHandler(async (req: Request, res: Response) => {
  const event = await eventService.createEvent(req.body, req.user!.id);
  res.status(201).json({
    success: true,
    data: { event },
  });
});

export const updateEvent = asyncHandler(async (req: Request, res: Response) => {
  const event = await eventService.updateEvent(
    String(req.params.id),
    req.body,
    req.user!.id
  );
  res.status(200).json({
    success: true,
    data: { event },
  });
});

export const deleteEvent = asyncHandler(async (req: Request, res: Response) => {
  await eventService.deleteEvent(String(req.params.id), req.user!.id);
  res.status(200).json({
    success: true,
    data: { message: 'Event deleted successfully' },
  });
});
