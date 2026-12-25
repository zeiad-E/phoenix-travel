/** An answer of the API that is not a success. `code` is one of the API's own words, e.g. BOOKING_UNAVAILABLE. */
export class ApiError extends Error {
  constructor(status, { code = 'OTHER', message = '', details } = {}) {
    super(message || code);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Calls the API from the browser, on this same site: a GET, or a POST when there is a body.
 * Throws an ApiError, also when there is no connection.
 */
export async function api(path, { body, method = body ? 'POST' : 'GET', signal } = {}) {
  let res;
  try {
    res = await fetch(`/api/v1${path}`, {
      signal,
      method,
      ...(body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError(0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error);
  return data;
}
