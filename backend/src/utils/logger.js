import pino from 'pino';
import { config } from '../config/env.js';

// One JSON line per event. Secrets never reach the log: auth headers and cookies are redacted.
export const logger = pino({
  level: config.logLevel,
  base: { service: 'phoenix-backend' },
  redact: {
    paths: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
    censor: '[redacted]',
  },
});
