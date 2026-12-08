import { z } from 'zod';

export const listEventsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  sport: z.string().trim().max(40).optional(),
  stadiumId: z.string().uuid().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  featured: z.enum(['true', 'false']).optional(),
  status: z
    .enum(['scheduled', 'selling_fast', 'sold_out', 'completed', 'cancelled', 'all'])
    .optional(),
  includePast: z.enum(['true', 'false']).optional(),
});

export const createEventSchema = z.object({
  stadiumId: z.string().uuid(),
  title: z.string().trim().min(3).max(200),
  sportType: z.string().trim().min(2).max(40),
  tournament: z.string().trim().min(2).max(120),
  homeTeam: z.string().trim().min(2).max(120),
  awayTeam: z.string().trim().min(2).max(120),
  homeCode: z.string().trim().min(2).max(10).transform((v) => v.toUpperCase()),
  awayCode: z.string().trim().min(2).max(10).transform((v) => v.toUpperCase()),
  eventDate: z.string().datetime({ offset: true }).or(z.string().min(10)),
  doorsOpenAt: z.string().datetime({ offset: true }).optional(),
  priceMultiplier: z.number().min(0.25).max(5).default(1),
  status: z
    .enum(['scheduled', 'selling_fast', 'sold_out', 'completed', 'cancelled'])
    .default('scheduled'),
  isFeatured: z.boolean().default(false),
  bannerImage: z.string().trim().max(500).optional(),
  description: z.string().trim().min(10).max(2000),
});

export const updateEventSchema = createEventSchema.partial();
