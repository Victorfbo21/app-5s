import cors from 'cors';
import express, { type Express } from 'express';
import { env } from './config/env.js';
import { errorHandler } from './middlewares/error-handler.js';
import { notFound } from './middlewares/not-found.js';
import { requestId } from './middlewares/request-id.js';
import { routes } from './routes/index.js';

/** Compõe a aplicação Express. Não abre porta: isso é responsabilidade de server.ts. */
export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', true);

  app.use(requestId);
  app.use(cors({ origin: env.corsOrigins, exposedHeaders: ['X-Request-Id'] }));
  app.use(express.json({ limit: '1mb' }));

  app.use(routes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
