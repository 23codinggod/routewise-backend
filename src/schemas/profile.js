import { z } from 'zod';
import { areaName, fullName } from './common.js';

export const profileUpdateSchema = z
  .object({
    fullName: fullName.optional(),
    homeArea: areaName.nullable().optional(),
    workArea: areaName.nullable().optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    error: 'Send at least one of fullName, homeArea or workArea.',
  });
