import 'server-only';
import { cookies } from 'next/headers';

const API = (process.env.API_INTERNAL_URL || 'http://localhost:4000').replace(/\/$/, '');

/** The secret first part of the dashboard's address. Pages get here only through it (see proxy.js). */
export const adminBase = (lang) => `/${lang}/${process.env.ADMIN_PATH}`;

/** Who is signed in, or null. The API decides; this only asks it with the visitor's own cookie. */
export async function currentAdmin() {
  const token = (await cookies()).get('px_at')?.value;
  if (!token) return null;
  const res = await fetch(`${API}/api/v1/admin/auth/me`, { headers: { cookie: `px_at=${token}` }, cache: 'no-store', signal: AbortSignal.timeout(5000) });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`API /admin/auth/me: HTTP ${res.status}`);
  return (await res.json()).admin;
}
