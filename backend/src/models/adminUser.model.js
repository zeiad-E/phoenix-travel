import { prisma } from '../db/prisma.js';

// Data access for admin accounts. Every function takes an optional transaction client.

export const findById = (id, db = prisma) => db.adminUser.findUnique({ where: { id } });

export const findByUsername = (username, db = prisma) => db.adminUser.findUnique({ where: { username } });

export const listAll = (db = prisma) => db.adminUser.findMany({ orderBy: { createdAt: 'asc' } });

export const count = (db = prisma) => db.adminUser.count();

export const create = (data, db = prisma) => db.adminUser.create({ data });

export const update = (id, data, db = prisma) => db.adminUser.update({ where: { id }, data });

export const remove = (id, db = prisma) => db.adminUser.delete({ where: { id } });

export const touchLastLogin = (id, db = prisma) => db.adminUser.update({ where: { id }, data: { lastLoginAt: new Date() } });

// Locks every admin row until the transaction ends, so two admins changing the admin list at
// the same moment run one after the other (e.g. two admins deleting each other).
export const lockAll = (db) => db.$queryRaw`SELECT id FROM "AdminUser" FOR UPDATE`;
