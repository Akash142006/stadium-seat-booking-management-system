import { Request, Response } from 'express';
import * as adminService from '../services/adminService';
import { asyncHandler } from '../utils/asyncHandler';

export const getDashboard = asyncHandler(async (_req: Request, res: Response) => {
  const dashboard = await adminService.getAdminDashboard();
  res.status(200).json({
    success: true,
    data: dashboard,
  });
});

export const getAllBookings = asyncHandler(async (req: Request, res: Response) => {
  const bookings = await adminService.listAllBookings({
    status: req.query.status as string | undefined,
    search: req.query.search as string | undefined,
  });
  res.status(200).json({
    success: true,
    data: { bookings, count: bookings.length },
  });
});

export const getAnalytics = asyncHandler(async (_req: Request, res: Response) => {
  const analytics = await adminService.getAdminAnalytics();
  res.status(200).json({
    success: true,
    data: analytics,
  });
});

export const listUsers = asyncHandler(async (_req: Request, res: Response) => {
  const users = await adminService.listUsers();
  res.status(200).json({
    success: true,
    data: { users, count: users.length },
  });
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await adminService.updateUserByAdmin(
    String(req.params.id),
    req.body,
    req.user!.id
  );
  res.status(200).json({
    success: true,
    data: { user },
  });
});

export const toggleSeatBlock = asyncHandler(async (req: Request, res: Response) => {
  const result = await adminService.toggleEventSeatBlock(
    String(req.params.seatId),
    req.body.eventId,
    req.body.blocked
  );
  res.status(200).json({
    success: true,
    data: result,
  });
});
