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

// An untouched search field arrives as "", which Number() would turn into 0.
export function optionalFilter(schema) {
  return z.preprocess((value) => (value === '' ? undefined : value), schema.optional());
}

export const pageFields = {
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

const MAX_POSTGRES_INTEGER = 2_147_483_647;

export const id = z.coerce.number().int().min(1).max(MAX_POSTGRES_INTEGER);

export const idParams = z.object({ id });
export const routeIdParams = z.object({ routeId: id });
export const entryIdParams = z.object({ entryId: id });
