import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { validate } from '../middleware/validate.js';
import { bookmarkEntry, getBookmarkedEntries, removeBookmark } from '../queries/guide.js';
import { getSavedRoutes, saveRoute, unsaveRoute } from '../queries/savedRoutes.js';
import { getRoutesContributedBy } from '../queries/transitRoutes.js';
import { getUserById, updateProfile } from '../queries/users.js';
import { entryIdParams, routeIdParams } from '../schemas/common.js';
import { profileUpdateSchema } from '../schemas/profile.js';

export const meRouter = Router();

meRouter.use(requireAuth);

meRouter.get('/', (req, res) => {
  res.json({ user: req.user });
});

meRouter.patch('/', validate({ body: profileUpdateSchema }), async (req, res) => {
  await updateProfile(req.user.id, req.valid.body);
  res.json({ user: await getUserById(req.user.id) });
});

meRouter.get('/saved-routes', async (req, res) => {
  res.json({ routes: await getSavedRoutes(req.user.id) });
});

meRouter.put('/saved-routes/:routeId', validate({ params: routeIdParams }), async (req, res) => {
  const saved = await saveRoute(req.user.id, req.valid.params.routeId);
  if (!saved) throw new HttpError(404, 'We could not find that route.');
  res.status(204).end();
});

meRouter.delete('/saved-routes/:routeId', validate({ params: routeIdParams }), async (req, res) => {
  await unsaveRoute(req.user.id, req.valid.params.routeId);
  res.status(204).end();
});

meRouter.get('/routes', async (req, res) => {
  res.json({ routes: await getRoutesContributedBy(req.user.id) });
});

meRouter.get('/bookmarks', async (req, res) => {
  res.json({ entries: await getBookmarkedEntries(req.user.id) });
});

meRouter.put('/bookmarks/:entryId', validate({ params: entryIdParams }), async (req, res) => {
  const bookmarked = await bookmarkEntry(req.user.id, req.valid.params.entryId);
  if (!bookmarked) throw new HttpError(404, 'We could not find that guide entry.');
  res.status(204).end();
});

meRouter.delete('/bookmarks/:entryId', validate({ params: entryIdParams }), async (req, res) => {
  await removeBookmark(req.user.id, req.valid.params.entryId);
  res.status(204).end();
});
