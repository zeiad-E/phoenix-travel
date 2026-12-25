import { z } from 'zod';
import { normalizeUsername } from './admin.validators.js';

// Login checks only that both fields are present and bounded; whether they are right is the
// service's job, and it answers the same way for every wrong pair.
export const LoginBody = z.object({
  username: z.string().overwrite(normalizeUsername).min(1).max(64),
  password: z.string().min(1).max(1024),
});
