import * as healthModel from '../models/health.model.js';
import { logger } from '../utils/logger.js';

// Is the API able to serve requests? Today that means: is the database reachable.
// The reason for a failure goes to the log only; the caller just learns "down".
export async function checkHealth() {
  try {
    await healthModel.pingDatabase();
    return { ok: true, db: 'ok' };
  } catch (err) {
    logger.error({ err }, 'Health check: database unreachable');
    return { ok: false, db: 'down' };
  }
}
