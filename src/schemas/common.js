import { z } from 'zod';

export const areaName = z
  .string({ error: 'Enter a place name.' })
  .transform((name) => name.trim().replace(/\s+/g, ' '))
  .pipe(
    z
      .string()
      .min(2, { error: 'Place names need at least 2 characters.' })
      .max(80, { error: 'Place names can be at most 80 characters.' }),
  );
