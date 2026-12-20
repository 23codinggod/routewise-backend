import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { getLatestReports } from '../queries/reports.js';
import { reportSearchSchema } from '../schemas/reports.js';

export const reportsRouter = Router();

reportsRouter.get('/', validate({ query: reportSearchSchema }), async (req, res) => {
  res.json({ reports: await getLatestReports(req.valid.query) });
});
