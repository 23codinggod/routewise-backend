import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { createGeneralLimiter } from './middleware/rateLimits.js';
import { areasRouter } from './routes/areas.js';
import { createAuthRouter } from './routes/auth.js';
import { meRouter } from './routes/me.js';
import { transitRoutesRouter } from './routes/transitRoutes.js';

const LOCALHOST_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export function createApp() {
  const app = express();

  // Render's proxy sits in front of the app; without this every visitor shares one IP.
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({ origin: [config.frontendOrigin, LOCALHOST_ORIGIN] }));

  // Above the rate limiter and free of database calls, because Render polls it constantly.
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(createGeneralLimiter());
  app.use(express.json({ limit: '20kb' }));

  app.use('/api/auth', createAuthRouter());
  app.use('/api/me', meRouter);
  app.use('/api/areas', areasRouter);
  app.use('/api/routes', transitRoutesRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
