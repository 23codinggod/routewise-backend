import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { getUserById, updateProfile } from '../queries/users.js';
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
