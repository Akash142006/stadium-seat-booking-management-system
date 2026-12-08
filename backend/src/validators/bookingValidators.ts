import { z } from 'zod';

export const holdSeatsSchema = z.object({
  eventId: z.string().uuid('Valid eventId is required'),
  seatIds: z
    .array(z.string().uuid('Each seatId must be a valid UUID'))
    .min(1, 'Select at least 1 seat')
    .max(8, 'Maximum 8 seats per reservation'),
});

export const confirmBookingSchema = z.object({
  holdId: z.string().uuid('Valid holdId is required'),
  attendeeName: z.string().trim().min(2, 'Attendee name is required').max(120),
  attendeeEmail: z.string().trim().email('Valid attendee email is required').max(255),
  paymentMethodLabel: z
    .string()
    .trim()
    .min(3)
    .max(80)
    .default('Simulated Card •••• 4242'),
});

export const cancelBookingSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

export const updateUserAdminSchema = z.object({
  role: z.enum(['customer', 'admin']).optional(),
  isActive: z.boolean().optional(),
});

export const toggleSeatBlockSchema = z.object({
  eventId: z.string().uuid(),
  blocked: z.boolean(),
});
