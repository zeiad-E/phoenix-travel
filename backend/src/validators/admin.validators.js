import { z } from 'zod';
import { PASSWORD_MAX_BYTES, PASSWORD_MIN_LENGTH } from '../utils/password.js';

// The rules for admin accounts, shared by the API and the admin:create script.

export const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,32}$/;

// Usernames ignore case: they are stored and looked up in lower case, without surrounding
// spaces, so "Moamen" typed on a phone keyboard is the same account as "moamen".
export const normalizeUsername = (username) => username.trim().toLowerCase();

export const usernameSchema = z
  .string()
  .overwrite(normalizeUsername)
  .regex(USERNAME_PATTERN, 'must be 3-32 characters: letters, digits, dot, dash or underscore');

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `must be at least ${PASSWORD_MIN_LENGTH} characters`)
  .refine((password) => Buffer.byteLength(password, 'utf8') <= PASSWORD_MAX_BYTES, `must be at most ${PASSWORD_MAX_BYTES} bytes`);

export const AdminIdParams = z.object({ id: z.string().min(1).max(64) });

export const CreateAdminBody = z.object({ username: usernameSchema, password: passwordSchema });

export const UpdateAdminBody = z
  .object({ username: usernameSchema.optional(), password: passwordSchema.optional() })
  .refine((body) => body.username !== undefined || body.password !== undefined, 'send a new username, a new password, or both');
