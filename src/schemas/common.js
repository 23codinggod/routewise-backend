import { z } from 'zod';

export const fullName = z
  .string({ error: 'Enter your name.' })
  .trim()
  .min(1, { error: 'Enter your name.' })
  .max(100, { error: 'Names can be at most 100 characters.' });

export const areaName = z
  .string({ error: 'Enter a place name.' })
  .transform((name) => name.trim().replace(/\s+/g, ' '))
  .pipe(
    z
      .string()
      .min(2, { error: 'Place names need at least 2 characters.' })
      .max(80, { error: 'Place names can be at most 80 characters.' }),
  );

const MAX_POSTGRES_INTEGER = 2_147_483_647;

const id = z.coerce.number().int().min(1).max(MAX_POSTGRES_INTEGER);

export const idParams = z.object({ id });
export const routeIdParams = z.object({ routeId: id });
