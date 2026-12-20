import bcrypt from 'bcrypt';
import { Router } from 'express';
import { UNIQUE_VIOLATION } from '../db.js';
import { HttpError } from '../middleware/errors.js';
import { createAuthLimiter } from '../middleware/rateLimits.js';
import { validate } from '../middleware/validate.js';
import { createCommuter, getLoginDetails, getUserById, recordActivity } from '../queries/users.js';
import { loginSchema, registerSchema } from '../schemas/auth.js';
import { createToken } from '../tokens.js';

// Each step up doubles the hashing time, and Render's free CPU is small.
const BCRYPT_COST = 10;

export function createAuthRouter() {
  const router = Router();
  router.use(createAuthLimiter());

  router.post('/register', validate({ body: registerSchema }), async (req, res) => {
    const { password, ...details } = req.valid.body;
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

    let userId;
    try {
      userId = await createCommuter({ ...details, passwordHash });
    } catch (error) {
      if (error.code === UNIQUE_VIOLATION) {
        throw new HttpError(409, 'An account with this email already exists.');
      }
      throw error;
    }

    res.status(201).json({ token: createToken(userId), user: await getUserById(userId) });
  });

  router.post('/login', validate({ body: loginSchema }), async (req, res) => {
    const { email, password } = req.valid.body;
    const account = await getLoginDetails(email);

    if (!account || !(await bcrypt.compare(password, account.passwordHash))) {
      throw new HttpError(401, 'Wrong email or password.');
    }

    await recordActivity(account.id);
    res.json({ token: createToken(account.id), user: await getUserById(account.id) });
  });

  return router;
}
