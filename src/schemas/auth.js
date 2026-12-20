import { z } from 'zod';
import { areaName } from './common.js';

const email = z
  .string({ error: 'Enter your email address.' })
  .trim()
  .toLowerCase()
  .max(254, { error: 'That email address is too long.' })
  .pipe(z.email({ error: 'Enter a valid email address.' }));

export const registerSchema = z.object({
  email,
  password: z
    .string({ error: 'Enter a password.' })
    .min(8, { error: 'Use at least 8 characters.' })
    // bcrypt silently ignores everything after 72 bytes.
    .refine((password) => Buffer.byteLength(password) <= 72, { error: 'That password is too long.' }),
  fullName: z
    .string({ error: 'Enter your name.' })
    .trim()
    .min(1, { error: 'Enter your name.' })
    .max(100, { error: 'Names can be at most 100 characters.' }),
  homeArea: areaName.optional(),
  workArea: areaName.optional(),
});

export const loginSchema = z.object({
  email,
  password: z.string({ error: 'Enter your password.' }).min(1, { error: 'Enter your password.' }),
});
