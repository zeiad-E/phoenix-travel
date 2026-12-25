import { api, ApiError } from '@/lib/api/client';

let refreshing;

/** New sign-in cookies from the longer-lived one. However many calls ask at once, one request is made. */
const refresh = () =>
  (refreshing ??= api('/admin/auth/refresh', { method: 'POST' })
    .catch(() => {})
    .finally(() => (refreshing = undefined)));

/** Runs a call. When the 15 minutes of the sign-in are over: refresh, try once more, then ask to sign in. */
async function signedIn(call) {
  try {
    return await call();
  } catch (error) {
    if (error.status !== 401) throw error;
  }
  await refresh(); // whatever it answers: another tab may have refreshed first
  try {
    return await call();
  } catch (error) {
    if (error.status === 401) window.dispatchEvent(new Event('admin:signed-out'));
    throw error;
  }
}

/** Every list on screen reads itself again (see useApi). */
const changed = () => window.dispatchEvent(new Event('admin:changed'));

/** A dashboard call: adminApi('/bookings/123', { method: 'PATCH', body: { … } }). */
export async function adminApi(path, options) {
  const data = await signedIn(() => api(`/admin${path}`, options));
  if (options?.body || options?.method) changed();
  return data;
}

/** Sends a photo or a video, telling how much has gone (0 to 1). fetch cannot do that. */
export async function uploadMedia(file, onProgress) {
  const media = await signedIn(
    () =>
      new Promise((resolve, reject) => {
        const body = new FormData();
        body.append('file', file);
        const request = new XMLHttpRequest();
        request.open('POST', '/api/v1/admin/media');
        request.responseType = 'json';
        request.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
        request.onerror = () => reject(new ApiError(0));
        request.onload = () => (request.status === 201 ? resolve(request.response.media) : reject(new ApiError(request.status, request.response?.error)));
        request.send(body);
      }),
  );
  changed();
  return media;
}

/** Saves a file the dashboard makes, such as the bookings for Excel. */
export async function download(path, name) {
  const blob = await signedIn(async () => {
    const res = await fetch(`/api/v1/admin${path}`).catch(() => null);
    if (!res?.ok) throw new ApiError(res?.status ?? 0, (await res?.json().catch(() => null))?.error);
    return res.blob();
  });
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
