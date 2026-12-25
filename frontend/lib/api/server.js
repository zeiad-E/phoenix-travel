import 'server-only';

const API = (process.env.API_INTERNAL_URL || 'http://localhost:4000').replace(/\/$/, '');

/**
 * Reads the public API from the server. The answer is kept for `revalidate` seconds, so a change in
 * the dashboard shows up within five minutes, and the API's limit per visitor is never near.
 * Returns null when there is no such thing, or when the API cannot be reached: a section can then
 * leave itself out. A page that is nothing without the answer passes `required` and gets the error
 * page instead of a wrong "not found".
 */
export async function apiServer(path, { lang, revalidate = 300, required = false }) {
  const url = new URL(`${API}/api/v1${path}`);
  url.searchParams.set('lang', lang);
  try {
    const res = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(5000) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (error) {
    console.error(`API ${path}: ${error.message}`);
    if (required) throw error;
    return null;
  }
}
