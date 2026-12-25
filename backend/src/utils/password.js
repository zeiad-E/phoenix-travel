import bcrypt from 'bcryptjs';

export const PASSWORD_MIN_LENGTH = 8;
const BCRYPT_COST = 12;

export const hashPassword = (plain) => bcrypt.hash(plain, BCRYPT_COST);
export const verifyPassword = (plain, hash) => bcrypt.compare(plain, hash);
