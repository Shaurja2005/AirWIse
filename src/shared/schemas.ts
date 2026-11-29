/** Zod schemas shared between client and server. Import types from types.ts for interface use. */

import { z } from 'zod';

export const profileSchema = z
  .object({
    children0to12: z.number().int().min(0).max(20).default(0),
    teens13to17: z.number().int().min(0).max(20).default(0),
    olderAdults: z.number().int().min(0).max(20).default(0),
    pregnancy: z.boolean().default(false),
    respiratoryOrCardiac: z.boolean().default(false),
    commuteMode: z
      .enum(['walk', 'cycle', 'two-wheeler', 'bus', 'metro', 'car', 'wfh'])
      .default('wfh'),
    commuteKmOneWay: z.number().min(0).max(200).default(0),
    commuteDaysPerWeek: z.number().int().min(0).max(7).default(5),
    outdoorExerciseMinutes: z.number().int().min(0).max(300).default(0),
    cookingFuel: z.enum(['lpg', 'induction', 'png', 'biomass', 'other']).default('lpg'),
    heating: z.enum(['none', 'electric', 'biomass-or-coal', 'other']).default('none'),
    homeType: z.enum(['apartment', 'independent-house', 'shared-room']).default('apartment'),
    hasPurifier: z.boolean().default(false),
    budget: z.enum(['low', 'medium', 'high']).default('low'),
  })
  .strict();

export const locationSchema = z
  .object({
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    label: z.string().min(1).max(80),
    countryCode: z.string().length(2).optional(),
    timezone: z.string().max(64).optional(),
  })
  .strict();

export const manualReadingSchema = z
  .object({
    pm25: z.number().min(0).max(1000).optional(),
    usAqi: z.number().int().min(0).max(500).optional(),
  })
  .strict()
  .refine((v) => v.pm25 !== undefined || v.usAqi !== undefined, {
    message: 'Provide at least pm25 or usAqi when using manualReading.',
  })
  .optional();

export const planRequestSchema = z
  .object({
    location: locationSchema,
    manualReading: manualReadingSchema,
    standard: z.enum(['IN_NAQI', 'US_AQI']).optional(),
    profile: profileSchema,
    audience: z.enum(['family', 'community']).default('family'),
    community: z
      .object({
        type: z.enum(['rwa', 'school', 'workplace']),
        size: z.enum(['<50', '50-300', '300+']),
      })
      .strict()
      .optional(),
    language: z.enum(['en', 'hi', 'te']).default('en'),
  })
  .strict();

export const chatTurnSchema = z
  .object({
    role: z.enum(['user', 'assistant']),
    text: z.string().min(1).max(500),
  })
  .strict();

export const chatRequestSchema = z
  .object({
    location: locationSchema,
    profile: profileSchema,
    language: z.enum(['en', 'hi', 'te']).default('en'),
    planActionTitles: z.array(z.string().max(100)).max(14).optional(),
    turns: z.array(chatTurnSchema).min(1).max(20),
    standard: z.enum(['IN_NAQI', 'US_AQI']).optional(),
  })
  .strict();

export const commuteSwapSchema = z
  .object({
    distanceKmOneWay: z.number().min(0).max(200),
    daysPerWeek: z.number().min(0).max(7),
    from: z.enum(['walk', 'cycle', 'two-wheeler', 'bus', 'metro', 'car', 'electric-car']),
    to: z.enum(['walk', 'cycle', 'two-wheeler', 'bus', 'metro', 'car', 'electric-car']),
    occupancyFrom: z.number().int().min(1).max(8).optional(),
    occupancyTo: z.number().int().min(1).max(8).optional(),
    weeks: z.number().int().min(1).max(52).optional(),
  })
  .strict();

const simEffectSchema = z.enum([
  'windows-closed-peak',
  'purifier',
  'n95-commute',
  'n95-exercise',
  'shift-exercise-window',
  'skip-outdoor-exercise',
  'wfh-day',
  'commute-mode:walk',
  'commute-mode:cycle',
  'commute-mode:two-wheeler',
  'commute-mode:bus',
  'commute-mode:metro',
  'commute-mode:car',
  'commute-mode:wfh',
]);

export const exposureRequestSchema = z
  .object({
    profile: profileSchema,
    pm25: z.number().min(0).max(1000),
    severity: z.number().int().min(0).max(5),
    exerciseWindowPm25: z.number().min(0).max(1000).optional(),
    effects: z.array(simEffectSchema).max(20),
  })
  .strict();

export const geocodeQuerySchema = z
  .object({
    q: z.string().trim().min(2).max(80),
  })
  .strict();

export const airQuerySchema = z
  .object({
    lat: z.coerce.number().min(-90).max(90),
    lon: z.coerce.number().min(-180).max(180),
    standard: z.enum(['IN_NAQI', 'US_AQI']).optional(),
  })
  .strict();
