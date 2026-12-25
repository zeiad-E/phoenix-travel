# Phoenix Travel API

The backend in `backend/` serves the public website and the dashboard. This guide covers the rules every endpoint follows. The full reference, with every request and response, is the OpenAPI file:

- **Swagger UI:** `http://localhost:4000/api/docs`
- **Raw spec:** `http://localhost:4000/api/docs/openapi.yaml` (source: `backend/docs/openapi.yaml`)

## Base URL

All endpoints live under **`/api/v1`**, e.g. `GET http://localhost:4000/api/v1/health`. Uploaded media is served from `/uploads/...`.

The API speaks **JSON only**. Send request bodies as `application/json`, at most **1 MB**; a body of any other type is not read at all (file uploads, added in P4, use `multipart/form-data` with their own limits). From P3, dashboard write endpoints answer `415` to any other content type.

## Languages

Text the admin types (service names, descriptions…) is stored in every language. Public endpoints return it in one language, chosen in this order:

1. the `?lang=` query parameter (`en` or `ar`);
2. the `Accept-Language` header;
3. English.

If the chosen language has no text for a field, English is used, then any language that has text. A field is never blank because one translation is missing. The response's `Content-Language` header says which language was used.

Dashboard endpoints return the raw `{ "en": "…", "ar": "…" }` objects instead, so the admin can edit every language.

Interface text (buttons, menus) and the static pages are not in the API: they live in the frontend's `ar.json` / `en.json`.

## Authentication (dashboard only)

Public endpoints need no login. Endpoints under `/api/v1/admin/...` need a signed-in admin. They are added in P3:

| Step | Endpoint | What happens |
|---|---|---|
| Sign in | `POST /admin/auth/login` `{ username, password }` | Sets two `httpOnly` cookies: `px_at`, the access token (a JWT, valid 15 minutes), and `px_rt`, the refresh token (valid 7 days, sent only to `/api/v1/admin/auth`). |
| Call the API | any `/admin/...` | The browser sends `px_at` automatically. API clients may send `Authorization: Bearer <access token>` instead. |
| Token expired | `POST /admin/auth/refresh` | Gets a new access token and a **new** refresh token; the old refresh token stops working. |
| Sign out | `POST /admin/auth/logout` | Deletes the refresh token and clears both cookies. |

Only a hash of each refresh token is stored, so a stolen database copy cannot be used to sign in. Changing an admin's password signs that admin out everywhere. Login is limited to 5 attempts per 15 minutes.

## Errors

Every error has the same shape:

```json
{ "error": { "code": "VALIDATION_FAILED", "message": "Some fields are invalid.", "details": [{ "path": "body.name", "message": "is required" }] } }
```

- `code` is stable: switch on it, never on `message`.
- `details` appears when there is more to say (e.g. which fields failed).
- On a `500`, the error carries a `requestId`. Every response also has an `x-request-id` header. Quote it when reporting a problem; it points to the exact server log line.

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION_FAILED` | A field is missing or wrong; `details` lists each one. |
| 400 | `INVALID_JSON` | The body is not valid JSON. |
| 400 | `BAD_REQUEST` | The request could not be read (e.g. a malformed URL or body encoding). |
| 401 | `UNAUTHENTICATED` | Not signed in, or the access token expired. Every `/admin/...` path answers this without a valid token, even one that does not exist. |
| 404 | `NOT_FOUND` | No such route or record. |
| 409 | `ALREADY_EXISTS` | A unique value (e.g. a slug) is already taken. |
| 409 | `REFERENCE_CONFLICT` | The record is linked to other data. |
| 413 | `PAYLOAD_TOO_LARGE` | The body is over the size limit. |
| 415 | `UNSUPPORTED_ENCODING` / `UNSUPPORTED_CHARSET` | The body uses an encoding the API does not read. |
| 429 | `TOO_MANY_REQUESTS` | Rate limit reached; wait `Retry-After` seconds. |
| 500 | `INTERNAL_ERROR` | A bug on our side; quote `requestId`. |
| 503 | — | `GET /health` only: the database is down. |

Later phases add their own codes (e.g. `BOOKING_UNAVAILABLE`); each is listed with its endpoint in the OpenAPI file.

## Pagination

List endpoints take `?page=1&pageSize=20` (`pageSize` at most 100) and return:

```json
{ "data": [ … ], "meta": { "page": 1, "pageSize": 20, "total": 42 } }
```

## Rate limits

Each IP may make **300 requests per 5 minutes** across the API. Sensitive endpoints (login, bookings, reviews) add stricter limits of their own. Every response carries the standard `RateLimit` and `RateLimit-Policy` headers.

Limits count the visitor's IP, so behind a proxy (Nginx, a load balancer) set `TRUST_PROXY_HOPS` to the number of proxies. Otherwise every visitor shares the proxy's IP and its limit.

## Dates and money

- Booking dates are calendar dates, `YYYY-MM-DD`, in Marsa Matrouh time (Africa/Cairo). A stay `2027-08-08` → `2027-08-10` is two nights; the check-out day is free for the next guest.
- Timestamps (`createdAt`, …) are ISO 8601 in UTC.
- Prices are Egyptian pounds (EGP) with two decimals, sent as strings such as `"1250.00"` so no precision is lost.

## Endpoint index

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | — | API and database status |

This table grows with each phase (catalog in P4, bookings in P5, reviews and reports in P6).
