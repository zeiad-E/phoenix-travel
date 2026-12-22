import * as adminUsers from '../models/adminUser.model.js';
import { transaction } from '../models/transaction.js';
import { conflict, notFound, unauthorized, unprocessable } from '../utils/httpError.js';
import { hashPassword } from '../utils/password.js';
import * as authService from './auth.service.js';

// Admin accounts (ADM-05): any signed-in admin can list, add, edit and remove admins.
// `actor` is the admin making the request (req.admin).

const usernameTaken = () => conflict('USERNAME_TAKEN', 'This username is already used by another admin.');
const adminNotFound = () => notFound('ADMIN_NOT_FOUND', 'This admin account does not exist.');
const isUniqueViolation = (err) => err?.code === 'P2002';

export const list = () => adminUsers.listAll();

export async function create({ username, password }) {
  if (await adminUsers.findByUsername(username)) throw usernameTaken();
  const passwordHash = await hashPassword(password);
  try {
    return await adminUsers.create({ username, passwordHash });
  } catch (err) {
    if (isUniqueViolation(err)) throw usernameTaken(); // taken in the meantime
    throw err;
  }
}

// Changes the username and/or password. A new password signs that admin out everywhere.
// When admins change their own password, this device stays signed in: the result then holds
// a fresh `session` for the controller to put in cookies.
export async function update(actor, id, { username, password }) {
  const target = await adminUsers.findById(id);
  if (!target) throw adminNotFound();
  if (username !== undefined && username !== target.username && (await adminUsers.findByUsername(username))) throw usernameTaken();

  const data = {};
  if (username !== undefined) data.username = username;
  if (password !== undefined) {
    data.passwordHash = await hashPassword(password); // slow: outside the transaction
    data.sessionVersion = { increment: 1 }; // ends every session started before this change
  }

  try {
    return await transaction(async (tx) => {
      const admin = await adminUsers.update(id, data, tx);
      if (password === undefined) return { admin };
      await authService.signOutEverywhere(id, tx);
      if (actor.id !== id) return { admin };
      return { admin, session: await authService.createSession(admin, tx) };
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw usernameTaken();
    if (err?.code === 'P2025') throw adminNotFound(); // deleted in the meantime
    throw err;
  }
}

// Deletes an admin (their refresh tokens go with them). Admins cannot delete themselves, and
// the last admin can never be deleted. The admin rows are locked first, so two admins
// deleting each other at the same moment run one after the other and one account always remains.
export async function remove(actor, id) {
  if (actor.id === id) throw unprocessable('CANNOT_DELETE_SELF', 'You cannot delete your own account.');

  await transaction(async (tx) => {
    await adminUsers.lockAll(tx);
    if (!(await adminUsers.findById(id, tx))) throw adminNotFound();
    if ((await adminUsers.count(tx)) <= 1) throw unprocessable('LAST_ADMIN', 'The last admin account cannot be deleted.');
    if (!(await adminUsers.findById(actor.id, tx))) throw unauthorized(); // the actor was deleted meanwhile
    await adminUsers.remove(id, tx);
  });
}
