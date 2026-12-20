import { getUserById, recordActivity } from '../queries/users.js';
import { getUserIdFromToken } from '../tokens.js';
import { HttpError } from './errors.js';

export async function requireAuth(req, res, next) {
  const [scheme, token] = (req.get('Authorization') ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Log in to continue.');

  let userId;
  try {
    userId = getUserIdFromToken(token);
  } catch {
    throw new HttpError(401, 'Your session has ended. Log in again.');
  }

  // The role comes from the database, not the token, so a role change applies immediately.
  const user = await getUserById(userId);
  if (!user) throw new HttpError(401, 'Your session has ended. Log in again.');

  await recordActivity(user.id);
  req.user = user;
  next();
}

export function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') throw new HttpError(403, 'Only admins can do this.');
  next();
}
