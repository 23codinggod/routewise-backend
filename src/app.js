import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { createGeneralLimiter } from './middleware/rateLimits.js';
import { adminRouter } from './routes/admin.js';
import { areasRouter } from './routes/areas.js';
import { createAuthRouter } from './routes/auth.js';
import { guideRouter } from './routes/guide.js';
import { meRouter } from './routes/me.js';
import { reportsRouter } from './routes/reports.js';
import { transitRoutesRouter } from './routes/transitRoutes.js';

const LOCALHOST_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

// Cloudflare plus Render's own proxies, checked against the live service.
const PROXIES_IN_FRONT = 3;

export function createApp() {
  const app = express();

  // Too low and visitors share a rate limit; too high and they can fake their address.
  app.set('trust proxy', PROXIES_IN_FRONT);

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
  app.use('/api/reports', reportsRouter);
  app.use('/api/guide', guideRouter);
  app.use('/api/admin', adminRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
