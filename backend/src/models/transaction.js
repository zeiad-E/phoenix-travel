import { prisma } from '../db/prisma.js';

// Runs `work(tx)` in one database transaction: everything commits together or nothing does.
// Services use this instead of importing the Prisma client, and pass `tx` to the models.
export const transaction = (work) => prisma.$transaction(work);
