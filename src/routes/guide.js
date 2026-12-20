import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { getGuideCategories, searchGuideEntries } from '../queries/guide.js';
import { guideSearchSchema } from '../schemas/guide.js';

export const guideRouter = Router();

guideRouter.get('/categories', async (req, res) => {
  res.json({ categories: await getGuideCategories() });
});

guideRouter.get('/entries', validate({ query: guideSearchSchema }), async (req, res) => {
  res.json({ entries: await searchGuideEntries(req.valid.query) });
});
