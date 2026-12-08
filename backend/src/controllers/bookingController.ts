import { Request, Response } from 'express';
import * as bookingService from '../services/bookingService';
import { asyncHandler } from '../utils/asyncHandler';

export const holdSeats = asyncHandler(async (req: Request, res: Response) => {
  const hold = await bookingService.holdSeats({
    userId: req.user!.id,
    eventId: req.body.eventId,
    seatIds: req.body.seatIds,
  });
  res.status(201).json({
    success: true,
    data: { hold },
  });
});

export const releaseHold = asyncHandler(async (req: Request, res: Response) => {
  await bookingService.releaseHold({
    userId: req.user!.id,
    holdId: String(req.params.holdId),
  });
  res.status(200).json({
    success: true,
    data: { message: 'Reservation hold released' },
  });
});

export const confirmBooking = asyncHandler(async (req: Request, res: Response) => {
  const booking = await bookingService.confirmBooking({
    userId: req.user!.id,
    holdId: req.body.holdId,
    attendeeName: req.body.attendeeName,
    attendeeEmail: req.body.attendeeEmail,
    paymentMethodLabel: req.body.paymentMethodLabel,
  });
  res.status(201).json({
    success: true,
    data: { booking },
  });
});

export const getMyBookings = asyncHandler(async (req: Request, res: Response) => {
  const bookings = await bookingService.getMyBookings(req.user!.id);
  res.status(200).json({
    success: true,
    data: { bookings, count: bookings.length },
  });
});

export const getBookingById = asyncHandler(async (req: Request, res: Response) => {
  const booking = await bookingService.getBookingById(
    String(req.params.id),
    req.user!.id,
    req.user!.role
  );
  res.status(200).json({
    success: true,
    data: { booking },
  });
});

export const cancelBooking = asyncHandler(async (req: Request, res: Response) => {
  const booking = await bookingService.cancelBooking({
    bookingId: String(req.params.id),
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    reason: req.body?.reason,
  });
  res.status(200).json({
    success: true,
    data: { booking },
  });
});
