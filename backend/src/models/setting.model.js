import { prisma } from '../db/prisma.js';

// Data access for the key/value Setting table.

export const findMany = (keys, db = prisma) => db.setting.findMany({ where: { key: { in: keys } } });

export const upsert = (key, value, db = prisma) =>
  db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
