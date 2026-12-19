import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';

export const PASSWORD_MIN_LENGTH = 8;
// bcrypt ignores everything after the first 72 bytes, so longer passwords are refused
// rather than silently shortened.
export const PASSWORD_MAX_BYTES = 72;
const BCRYPT_COST = 12;

export const hashPassword = (plain) => bcrypt.hash(plain, BCRYPT_COST);
export const verifyPassword = (plain, hash) => bcrypt.compare(plain, hash);

// A hash of a random password, compared against when a username does not exist, so an
// unknown username takes as long to reject as a wrong password (no username probing by timing).
let dummyHash;
export const dummyPasswordHash = () => (dummyHash ??= hashPassword(randomBytes(16).toString('hex')));
