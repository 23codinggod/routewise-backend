import { z } from 'zod';
import { optionalFilter } from './common.js';

export const guideSearchSchema = z.object({
  category: optionalFilter(z.string({ error: 'Choose one category.' }).trim().max(40)),
  search: optionalFilter(z.string({ error: 'Enter one search phrase.' }).trim().max(80)),
});
