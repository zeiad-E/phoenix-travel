import { HOLD_EXPIRY_INTERVAL_MS } from '../config/constants.js';
import { expireStaleHolds } from '../services/booking.service.js';
import { logger } from '../utils/logger.js';

// Every few minutes, marks pending bookings whose hold ran out as EXPIRED (BKG-02). Nothing
// waits for it: availability ignores a hold the moment it ends. Returns a function that stops it.
export function startHoldExpiryJob() {
  const run = async () => {
    try {
      const count = await expireStaleHolds();
      if (count > 0) logger.info({ count }, 'Expired pending bookings');
    } catch (err) {
      logger.error({ err }, 'Could not expire pending bookings; trying again at the next run');
    }
  };
  run();
  const timer = setInterval(run, HOLD_EXPIRY_INTERVAL_MS);
  return () => clearInterval(timer);
}
