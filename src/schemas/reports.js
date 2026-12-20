import { z } from 'zod';
import { id, optionalFilter } from './common.js';

export const reportSearchSchema = z.object({
  routeId: optionalFilter(id),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const reportInputSchema = z
  .object({
    type: z.enum(['traffic', 'queue', 'delay', 'clear'], {
      error: 'Choose traffic, queue, delay or clear.',
    }),
    delayMinutes: z
      .number({ error: 'Enter the delay in minutes.' })
      .int({ error: 'Enter the delay in whole minutes.' })
      .min(0, { error: 'The delay cannot be negative.' })
      .max(240, { error: 'The delay can be at most 240 minutes.' }),
    note: z
      .string({ error: 'Write the note as text.' })
      .trim()
      .max(280, { error: 'Notes can be at most 280 characters.' })
      .optional(),
  })
  .refine(({ type, delayMinutes }) => type !== 'clear' || delayMinutes === 0, {
    path: ['delayMinutes'],
    error: 'A clear road must have a delay of 0 minutes.',
  });
