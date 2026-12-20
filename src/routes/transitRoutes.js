import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { validate } from '../middleware/validate.js';
import { createReport } from '../queries/reports.js';
import {
  createPendingRoute,
  getApprovedRoute,
  searchApprovedRoutes,
} from '../queries/transitRoutes.js';
import { idParams } from '../schemas/common.js';
import { reportInputSchema } from '../schemas/reports.js';
import { routeInputSchema, routeSearchSchema } from '../schemas/transitRoutes.js';
import { explainRouteError } from './routeErrors.js';

export const transitRoutesRouter = Router();

transitRoutesRouter.get('/', validate({ query: routeSearchSchema }), async (req, res) => {
  const { page, limit } = req.valid.query;
  const { routes, total } = await searchApprovedRoutes(req.valid.query);
  res.json({ routes, total, page, limit });
});

transitRoutesRouter.post('/', requireAuth, validate({ body: routeInputSchema }), async (req, res) => {
  try {
    const route = await createPendingRoute(req.user.id, req.valid.body);
    res.status(201).json({ route });
  } catch (error) {
    throw explainRouteError(error);
  }
});

transitRoutesRouter.get('/:id', validate({ params: idParams }), async (req, res) => {
  const route = await getApprovedRoute(req.valid.params.id);
  if (!route) throw new HttpError(404, 'We could not find that route.');
  res.json({ route });
});

transitRoutesRouter.post(
  '/:id/reports',
  requireAuth,
  validate({ params: idParams, body: reportInputSchema }),
  async (req, res) => {
    const report = await createReport(req.user.id, req.valid.params.id, req.valid.body);
    if (!report) throw new HttpError(404, 'We could not find that route.');
    res.status(201).json({ report });
  },
);
