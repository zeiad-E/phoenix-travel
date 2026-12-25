import { randomUUID } from 'node:crypto';
import { pinoHttp } from 'pino-http';
import { API_PREFIX } from '../config/constants.js';
import { logger } from '../utils/logger.js';

// A caller (the frontend, a proxy) may send its own id so one request can be traced across
// services. Anything else (too long, odd characters, header injection) is replaced.
const INCOMING_ID = /^[\w-]{8,64}$/;
const QUIET_PATHS = new Set([`${API_PREFIX}/health`]); // Docker health checks would flood the log

// Gives every request an id (req.id, echoed in the x-request-id header and in 500 bodies, so a
// user's error report can be matched to the exact log line) and logs one line when it finishes.
// Only the path is logged, never the query string, which can carry customer names or phones.
export function requestContext() {
  return pinoHttp({
    logger,
    genReqId(req, res) {
      const incoming = req.headers['x-request-id'];
      const id = typeof incoming === 'string' && INCOMING_ID.test(incoming) ? incoming : randomUUID();
      res.setHeader('x-request-id', id);
      return id;
    },
    autoLogging: { ignore: (req) => QUIET_PATHS.has(req.url.split('?')[0]) },
    customLogLevel(_req, res, err) {
      if (err || res.statusCode >= 500) return 'error';
      return res.statusCode >= 400 ? 'warn' : 'info';
    },
    serializers: {
      req: (req) => ({ id: req.id, method: req.method, path: req.url.split('?')[0] }),
      res: (res) => ({ statusCode: res.statusCode }),
    },
  });
}
