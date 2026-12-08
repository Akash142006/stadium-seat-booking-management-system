import { z } from 'zod';

export const createStadiumSchema = z.object({
  name: z.string().trim().min(3).max(160),
  city: z.string().trim().min(2).max(100),
  country: z.string().trim().min(2).max(100),
  address: z.string().trim().min(5).max(300),
  sportSurface: z
    .enum(['football_pitch', 'cricket_oval', 'arena_court', 'tennis_court'])
    .default('football_pitch'),
  capacity: z.number().int().min(500).max(200000),
  description: z.string().trim().min(10).max(2000),
  imageUrl: z.string().trim().max(500).optional(),
  priceScale: z.number().min(0.4).max(3.5).default(1.0),
});

export const updateStadiumSchema = z.object({
  name: z.string().trim().min(3).max(160).optional(),
  city: z.string().trim().min(2).max(100).optional(),
  country: z.string().trim().min(2).max(100).optional(),
  address: z.string().trim().min(5).max(300).optional(),
  sportSurface: z
    .enum(['football_pitch', 'cricket_oval', 'arena_court', 'tennis_court'])
    .optional(),
  capacity: z.number().int().min(500).max(200000).optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  imageUrl: z.string().trim().max(500).optional(),
});

export const stadiumSeatsQuerySchema = z.object({
  eventId: z.string().uuid().optional(),
  stand: z.enum(['north', 'south', 'east', 'west']).optional(),
  tier: z.enum(['vip', 'premium', 'standard', 'economy']).optional(),
});
