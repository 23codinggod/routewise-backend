import { rateLimit } from 'express-rate-limit';

const FIFTEEN_MINUTES = 15 * 60 * 1000;

const shared = {
  windowMs: FIFTEEN_MINUTES,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { message: 'Too many requests. Wait a few minutes and try again.' } },
};

export function createGeneralLimiter() {
  return rateLimit({ ...shared, limit: 300 });
}

// Only failures count, so normal logins from a shared campus network are not blocked.
export function createAuthLimiter() {
  return rateLimit({ ...shared, limit: 10, skipSuccessfulRequests: true });
}
