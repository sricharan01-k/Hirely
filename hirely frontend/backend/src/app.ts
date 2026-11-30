import express, { type Request, type Response, type NextFunction } from 'express';
import helmet from 'helmet';
import { v4 as uuidv4 } from 'uuid';
import config from './config.js';
import { createCorsMiddleware } from './middleware/cors.js';
import { createGeneralLimiter, createExtractLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFound as notFoundError, validationError } from './middleware/errors.js';
import type { Repos } from './repositories/types.js';
import healthRouter from './routes/health.js';
import { createExtractRouter } from './routes/extract.js';
import { createProfilesRouter } from './routes/profiles.js';
import { createJobsRouter } from './routes/jobs.js';
import { createApplicationsRouter } from './routes/applications.js';

export function createApp(repos: Repos): express.Application {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(createCorsMiddleware(config.ALLOWED_ORIGIN));
  app.set('trust proxy', config.TRUST_PROXY);

  // JSON body parser with 10kb limit
  app.use(
    express.json({
      limit: '10kb',
      strict: true,
    }),
  );

  // Catch body-parser errors (malformed JSON, body too large)
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object') {
      const e = err as { type?: string; status?: number };
      if (e.type === 'entity.too.large' || e.status === 413) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Request body too large' },
        });
        return;
      }
      if (e.type === 'entity.parse.failed' || e.status === 400) {
        res.status(400).json({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid JSON body' },
        });
        return;
      }
    }
    next(err);
  });

  // Per-request JSON logging
  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestId = uuidv4();
    const start = Date.now();
    // Path without query string
    const path = req.path;

    res.on('finish', () => {
      const duration = Date.now() - start;
      // Never log device_id, query string, body, or transcript
      console.log(
        JSON.stringify({
          time: new Date().toISOString(),
          requestId,
          method: req.method,
          path,
          status: res.statusCode,
          duration,
        }),
      );
    });

    next();
  });

  const generalLimiter = createGeneralLimiter(config.RATE_LIMIT_PER_MIN);
  const extractLimiter = createExtractLimiter(config.EXTRACT_RATE_LIMIT_PER_MIN);

  // Mount routes under /api
  app.use('/api/health', generalLimiter, healthRouter);
  app.use('/api/profile/extract', generalLimiter, extractLimiter, createExtractRouter(repos));
  app.use('/api/profiles', generalLimiter, createProfilesRouter(repos));
  app.use('/api/jobs', generalLimiter, createJobsRouter(repos));
  app.use('/api/applications', generalLimiter, createApplicationsRouter(repos));

  // 404 for unknown routes
  app.use((_req: Request, _res: Response, next: NextFunction) => {
    next(notFoundError());
  });

  // Central error handler
  app.use(errorHandler);

  return app;
}
