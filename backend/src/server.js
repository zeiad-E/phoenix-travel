import { createApp } from './app.js';
import { SERVER_TIMEOUTS } from './config/constants.js';
import { config } from './config/env.js';
import { prisma } from './db/prisma.js';
import { startHoldExpiryJob } from './jobs/expireHolds.js';
import { logger } from './utils/logger.js';

// Starts the HTTP server and shuts it down cleanly: on SIGTERM (docker stop) or Ctrl+C it
// stops accepting connections, lets requests in flight finish, closes the database pool, exits.

const SHUTDOWN_GRACE_MS = 10_000;

const app = createApp();
const server = app.listen(config.port, () => {
  logger.info(`Phoenix Travel API listening on http://localhost:${config.port} (${config.nodeEnv})`);
});

const stopHoldExpiryJob = startHoldExpiryJob();

// Slow or stuck clients must not hold connections forever (values and reasons in constants.js).
Object.assign(server, SERVER_TIMEOUTS);

server.on('error', (err) => {
  logger.fatal({ err }, 'The HTTP server failed to start');
  process.exit(1);
});

let shuttingDown = false;

function shutdown(reason, exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`Shutting down (${reason})`);
  stopHoldExpiryJob();

  // If something hangs, exit anyway rather than block a deploy.
  setTimeout(() => {
    logger.error('Shutdown took too long; exiting');
    process.exit(1);
  }, SHUTDOWN_GRACE_MS).unref();

  server.close(async (err) => {
    if (err) logger.error({ err }, 'Error while closing the HTTP server');
    await prisma.$disconnect().catch((dbErr) => logger.error({ err: dbErr }, 'Error while closing the database pool'));
    process.exit(err ? 1 : exitCode);
  });
  server.closeIdleConnections();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// A bug that escaped every handler leaves the process in an unknown state: log it and restart
// (Docker's restart policy brings the server back).
process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Unhandled promise rejection');
  shutdown('unhandledRejection', 1);
});
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught exception');
  shutdown('uncaughtException', 1);
});
