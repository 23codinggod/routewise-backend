import { z } from 'zod';
import { optionalFilter } from './common.js';

export const guideSearchSchema = z.object({
  category: optionalFilter(z.string({ error: 'Choose one category.' }).trim().max(40)),
  search: optionalFilter(z.string({ error: 'Enter one search phrase.' }).trim().max(80)),
});

export const guideEntrySchema = z.object({
  title: z
    .string({ error: 'Enter a title.' })
    .trim()
    .min(1, { error: 'Enter a title.' })
    .max(120, { error: 'Titles can be at most 120 characters.' }),
  body: z
    .string({ error: 'Write the advice.' })
    .trim()
    .min(1, { error: 'Write the advice.' })
    .max(5000, { error: 'Advice can be at most 5000 characters.' }),
  categorySlug: z
    .string({ error: 'Choose a category.' })
    .min(1, { error: 'Choose a category.' }),
});

export const guideEntryUpdateSchema = guideEntrySchema
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, {
    error: 'Send at least one of title, body or categorySlug.',
  });
