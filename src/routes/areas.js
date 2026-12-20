import { Router } from 'express';
import { getKnownAreas } from '../queries/areas.js';

export const areasRouter = Router();

areasRouter.get('/', async (req, res) => {
  res.json({ areas: await getKnownAreas() });
});
