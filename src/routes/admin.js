import { Router } from 'express';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { validate } from '../middleware/validate.js';
import { flagReport, getReportsForReview, unflagReport } from '../queries/reports.js';
import { deleteRoute, getRoutesForReview, updateRoute } from '../queries/transitRoutes.js';
import { idParams } from '../schemas/common.js';
import { flagSchema, reportReviewSearchSchema } from '../schemas/reports.js';
import { routeReviewSearchSchema, routeUpdateSchema } from '../schemas/transitRoutes.js';
import { explainRouteError } from './routeErrors.js';

export const adminRouter = Router();

// Applied to the whole router, so a new admin endpoint cannot be left open by mistake.
adminRouter.use(requireAuth, requireAdmin);

adminRouter.get('/routes', validate({ query: routeReviewSearchSchema }), async (req, res) => {
  const { page, limit } = req.valid.query;
  const { routes, total } = await getRoutesForReview(req.valid.query);
  res.json({ routes, total, page, limit });
});

adminRouter.patch(
  '/routes/:id',
  validate({ params: idParams, body: routeUpdateSchema }),
  async (req, res) => {
    let route;
    try {
      route = await updateRoute(req.user.id, req.valid.params.id, req.valid.body);
    } catch (error) {
      throw explainRouteError(error);
    }
    if (!route) throw new HttpError(404, 'We could not find that route.');
    res.json({ route });
  },
);

adminRouter.delete('/routes/:id', validate({ params: idParams }), async (req, res) => {
  const deleted = await deleteRoute(req.valid.params.id);
  if (!deleted) throw new HttpError(404, 'We could not find that route.');
  res.status(204).end();
});

adminRouter.get('/reports', validate({ query: reportReviewSearchSchema }), async (req, res) => {
  const { page, limit } = req.valid.query;
  const { reports, total } = await getReportsForReview(req.valid.query);
  res.json({ reports, total, page, limit });
});

adminRouter.put(
  '/reports/:id/flag',
  validate({ params: idParams, body: flagSchema }),
  async (req, res) => {
    const report = await flagReport(req.user.id, req.valid.params.id, req.valid.body.reason);
    if (!report) throw new HttpError(404, 'We could not find that report.');
    res.json({ report });
  },
);

adminRouter.delete('/reports/:id/flag', validate({ params: idParams }), async (req, res) => {
  await unflagReport(req.valid.params.id);
  res.status(204).end();
});
