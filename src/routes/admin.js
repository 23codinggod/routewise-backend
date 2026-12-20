import { Router } from 'express';
import { UNIQUE_VIOLATION } from '../db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { validate } from '../middleware/validate.js';
import {
  createGuideEntry,
  deleteGuideEntry,
  getCategoryId,
  updateGuideEntry,
} from '../queries/guide.js';
import { flagReport, getReportsForReview, unflagReport } from '../queries/reports.js';
import { getStats } from '../queries/stats.js';
import { deleteRoute, getRoutesForReview, updateRoute } from '../queries/transitRoutes.js';
import { idParams } from '../schemas/common.js';
import { guideEntrySchema, guideEntryUpdateSchema } from '../schemas/guide.js';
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

async function findCategoryId(slug) {
  const categoryId = await getCategoryId(slug);
  if (!categoryId) {
    throw new HttpError(400, 'Check the highlighted fields.', {
      categorySlug: ['Choose a category from the list.'],
    });
  }
  return categoryId;
}

function explainGuideError(error) {
  if (error.code === UNIQUE_VIOLATION) {
    return new HttpError(409, 'There is already a guide entry with this title.');
  }
  return error;
}

adminRouter.post('/guide/entries', validate({ body: guideEntrySchema }), async (req, res) => {
  const { title, body, categorySlug } = req.valid.body;
  const categoryId = await findCategoryId(categorySlug);
  try {
    const entry = await createGuideEntry(req.user.id, { title, body, categoryId });
    res.status(201).json({ entry });
  } catch (error) {
    throw explainGuideError(error);
  }
});

adminRouter.patch(
  '/guide/entries/:id',
  validate({ params: idParams, body: guideEntryUpdateSchema }),
  async (req, res) => {
    const { title, body, categorySlug } = req.valid.body;
    const categoryId =
      categorySlug === undefined ? undefined : await findCategoryId(categorySlug);

    let entry;
    try {
      entry = await updateGuideEntry(req.valid.params.id, { title, body, categoryId });
    } catch (error) {
      throw explainGuideError(error);
    }
    if (!entry) throw new HttpError(404, 'We could not find that guide entry.');
    res.json({ entry });
  },
);

adminRouter.delete('/guide/entries/:id', validate({ params: idParams }), async (req, res) => {
  const deleted = await deleteGuideEntry(req.valid.params.id);
  if (!deleted) throw new HttpError(404, 'We could not find that guide entry.');
  res.status(204).end();
});

adminRouter.get('/stats', async (req, res) => {
  res.json(await getStats());
});
