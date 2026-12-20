import jwt from 'jsonwebtoken';
import { config } from './config.js';

const ALGORITHM = 'HS256';

export function createToken(userId) {
  return jwt.sign({}, config.jwtSecret, {
    algorithm: ALGORITHM,
    subject: String(userId),
    expiresIn: '7d',
  });
}

export function getUserIdFromToken(token) {
  const payload = jwt.verify(token, config.jwtSecret, { algorithms: [ALGORITHM] });
  return Number(payload.sub);
}
