import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { API_PREFIX, API_RATE_LIMIT, JSON_BODY_LIMIT } from './config/constants.js';
import { config } from './config/env.js';
import { errorHandler } from './middlewares/errors.js';
import { lang } from './middlewares/lang.js';
import { notFound } from './middlewares/notFound.js';
import { createRateLimiter } from './middlewares/rateLimit.js';
import { requestContext } from './middlewares/requestContext.js';
import { docsRoutes } from './routes/docs.routes.js';
import { createApiRouter } from './routes/index.js';

// Builds the Express app without starting it. server.js calls listen(); tests send
// requests to a fresh app in memory, with no port and nothing to shut down.
//
// Order matters: every request flows top to bottom through this list.
export function createApp({ apiRateLimit = API_RATE_LIMIT } = {}) {
  const app = express();

  app.disable('x-powered-by');
  // Number of proxies in front of the app. Makes req.ip the visitor's address, which the
  // rate limits key on. Trusting more hops than exist would let visitors fake their IP.
  app.set('trust proxy', config.trustProxyHops);
  // Flat query strings only (?a=1&a=2 → array, no nested objects): Express 5's default, kept on purpose.
  app.set('query parser', 'simple');

  // 1. Request id + access log.
  app.use(requestContext());

  // 2. Security headers. The API returns JSON only, so helmet's strict defaults fit as they are.
  app.use(helmet());

  // 3. Only the frontend's origin may call the API from a browser, with its cookies.
  //    Other origins get no CORS headers at all.
  app.use(
    cors({
      origin: (origin, done) => done(null, origin === config.frontendOrigin),
      credentials: true,
      maxAge: 600,
    }),
  );

  // 4. Bodies: JSON only (forms are not accepted), capped in size.
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use(cookieParser());

  // 5. Uploaded media. Public files: other origins (the frontend) may embed them.
  app.use(
    '/uploads',
    express.static(config.uploadDir, {
      index: false,
      dotfiles: 'deny',
      maxAge: '7d',
      setHeaders: (res) => res.set('Cross-Origin-Resource-Policy', 'cross-origin'),
    }),
  );

  // 6. The API: per-IP rate limit, response language, then the routes.
  app.use(API_PREFIX, createRateLimiter(apiRateLimit), lang(), createApiRouter());

  // 7. API reference (Swagger UI) and the raw OpenAPI file.
  app.use('/api/docs', docsRoutes());

  // 8. Nothing matched → 404; every error → one JSON shape. These two always stay last.
  app.use(notFound());
  app.use(errorHandler());

  return app;
}
