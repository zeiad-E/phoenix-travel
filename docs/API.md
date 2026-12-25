# Phoenix Travel API

The backend in `backend/` serves the public website and the dashboard. This guide covers the rules every endpoint follows. The full reference, with every request and response, is the OpenAPI file:

- **Swagger UI:** `http://localhost:4000/api/docs`
- **Raw spec:** `http://localhost:4000/api/docs/openapi.yaml` (source: `backend/docs/openapi.yaml`)

## Base URL

All endpoints live under **`/api/v1`**, e.g. `GET http://localhost:4000/api/v1/health`. Uploaded media is served from `/uploads/...`.

The API speaks **JSON only**. Send request bodies as `application/json`, at most **1 MB**; a body of any other type is not read at all (file uploads to `/admin/media` use `multipart/form-data` with their own limits). Dashboard writes (`POST`, `PUT`, `PATCH`, `DELETE` under `/admin`) answer `415 UNSUPPORTED_MEDIA_TYPE` to any other body type. A plain HTML form on another site cannot send JSON, so this blocks cross-site form attacks.

## Languages

Text the admin types (service names, descriptions…) is stored in every language. Public endpoints return it in one language, chosen in this order:

1. the `?lang=` query parameter (`en` or `ar`);
2. the `Accept-Language` header;
3. English.

If the chosen language has no text for a field, English is used, then any language that has text. A field is never blank because one translation is missing. The response's `Content-Language` header says which language was used.

Dashboard endpoints return the raw `{ "en": "…", "ar": "…" }` objects instead, so the admin can edit every language.

Interface text (buttons, menus) and the static pages are not in the API: they live in the frontend's `ar.json` / `en.json`.

## Authentication (dashboard only)

Public endpoints need no login. Endpoints under `/api/v1/admin/...` need a signed-in admin:

| Step | Endpoint | What happens |
|---|---|---|
| Sign in | `POST /admin/auth/login` `{ username, password }` | Sets two `httpOnly`, `SameSite=Lax` cookies: `px_at`, the access token (a JWT, valid 15 minutes), and `px_rt`, the refresh token (valid 7 days, sent only to `/api/v1/admin/auth`). The body has the admin and the access token (`{ admin, accessToken, expiresIn }`); the refresh token is never in a body. |
| Call the API | any `/admin/...` | The browser sends `px_at` automatically. API clients may send `Authorization: Bearer <access token>` instead. |
| Who am I | `GET /admin/auth/me` | The signed-in admin. |
| Token expired | `POST /admin/auth/refresh` | On a `401`, call this once, then retry. It sets a new access token and a **new** refresh token; the old refresh token stops working. If it answers `401 INVALID_REFRESH_TOKEN`, retry the original request once (another tab may have just refreshed), then sign in again. |
| Sign out | `POST /admin/auth/logout` | Deletes the refresh token and clears both cookies. |

- A wrong password and an unknown username get the same answer (`401 INVALID_CREDENTIALS`), so the login page does not reveal which usernames exist.
- Failed logins are limited to **5 per username and 20 in total per IP every 15 minutes** (`429 TOO_MANY_ATTEMPTS`). Successful logins do not count.
- Only a hash of each refresh token is stored, so a stolen database copy cannot be used to sign in.
- Changing an admin's password signs that admin out on every device at once, access tokens included, even a login or refresh that was running at that moment. Deleting an admin locks them out at once too.
- Two tabs refreshing with the same token at the same moment get one success and one `401`. A failed refresh never touches the cookies, so the winner's new cookies stay in place and the losing tab's retry works.
- In production the cookies are also `Secure`, so the site must be served over HTTPS.

### Admin accounts

Any admin can manage the admin accounts (`/admin/admins`). Usernames are 3-32 letters, digits, dots, dashes or underscores, and ignore case: `Moamen` and `moamen` are the same account, stored as `moamen`. Passwords are at least 8 characters and at most 72 bytes. Admins cannot delete themselves, and the last admin can never be deleted. The first admin is created from the command line with `npm run admin:create` (see the README).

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
| 401 | `INVALID_CREDENTIALS` | Login: wrong username or password. |
| 401 | `INVALID_REFRESH_TOKEN` | Refresh: the session ended; sign in again. |
| 404 | `NOT_FOUND` | No such route or record. |
| 404 | `CATEGORY_NOT_FOUND`, `HOTEL_NOT_FOUND`, `ITEM_NOT_FOUND`, `MEDIA_NOT_FOUND`, `ROUTE_NOT_FOUND`, `SLOT_NOT_FOUND`, `PRICE_RULE_NOT_FOUND`, `BLOCK_NOT_FOUND` | That record does not exist, or (on public pages) is hidden. |
| 400 | `UPLOAD_FAILED` | The multipart upload was malformed; send one file in the `file` field. |
| 409 | `SLUG_TAKEN` | Another record already uses this slug. |
| 409 | `CATEGORY_NOT_EMPTY` / `HOTEL_NOT_EMPTY` | It still has items (archived ones count). Hide it instead. |
| 409 | `MEDIA_IN_USE` | An item, hotel or category uses this media. |
| 409 | `PRICE_RULE_OVERLAP` | The dates overlap another period price of the item. |
| 409 | `SLOT_TIME_TAKEN` / `SLOT_HAS_BOOKINGS` | Another active slot, or a deactivated one with bookings (reactivate it), starts then / the slot is booked: it cannot be deleted or moved to another time, so deactivate it instead. |
| 409 | `ALREADY_EXISTS` | A unique value (e.g. a slug) is already taken. |
| 409 | `REFERENCE_CONFLICT` | The record is linked to other data. |
| 409 | `USERNAME_TAKEN` | Another admin already uses this username. |
| 413 | `PAYLOAD_TOO_LARGE` | The body is over the size limit. |
| 413 | `FILE_TOO_LARGE` | A photo over 10 MB or a video over 100 MB. |
| 415 | `UNSUPPORTED_MEDIA` | Not a JPEG, PNG, WebP or AVIF photo, nor an MP4 or WebM video (checked by content, not name). |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | A dashboard write sent a body that is not JSON (or multipart). |
| 415 | `UNSUPPORTED_ENCODING` / `UNSUPPORTED_CHARSET` | The body uses an encoding the API does not read. |
| 422 | `MODE_LOCKED` | The category has items, so its booking mode is fixed. |
| 422 | `WRONG_BOOKING_MODE` | This part does not apply to the item's booking mode (e.g. a route on an apartment). |
| 404 | `BOOKING_NOT_FOUND`, `PAYMENT_PROVIDER_NOT_FOUND` | No such booking / no payment provider with that name is set up. |
| 409 | `BLOCK_OVER_BOOKINGS` | Those units are already booked or blocked; `details.available` says how many are free. |
| 404 | `REVIEW_NOT_FOUND` | No such review. |
| 409 | `BOOKING_UNAVAILABLE` | The dates or places are taken; `details.available` says how many units are left. |
| 422 | `BOOKING_NOT_ALLOWED` | The item cannot be booked on the site (hidden, WhatsApp-only, or without a price). |
| 422 | `MIN_NIGHTS` / `TOO_MANY_GUESTS` / `NO_ROUND_TRIP` | The booking breaks one of the item's rules; `details` has the limit. |
| 422 | `PAYMENT_METHOD_DISABLED` | The payment method is off in Settings or not set up. |
| 422 | `INVALID_TRANSITION` | The booking's status cannot change that way; `details` has `from` and `to`. |
| 422 | `BLOCK_EXCEEDS_STOCK` | The block takes more units than the item has. |
| 422 | `CANNOT_DELETE_SELF` / `LAST_ADMIN` | An admin tried to delete their own account, or the last admin. |
| 429 | `TOO_MANY_REQUESTS` | Rate limit reached; wait `Retry-After` seconds. |
| 429 | `TOO_MANY_ATTEMPTS` | Too many failed logins; wait 15 minutes. |
| 429 | `TOO_MANY_BOOKINGS` | More than 10 bookings from this IP in an hour. |
| 429 | `TOO_MANY_REVIEWS` | This IP already sent 3 reviews in the last 24 hours. |
| 501 | `PROVIDER_NOT_IMPLEMENTED` | The payment provider has keys but its integration is not written yet. |
| 500 | `INTERNAL_ERROR` | A bug on our side; quote `requestId`. |
| 503 | — | `GET /health` only: the database is down. |

## Pagination

List endpoints take `?page=1&pageSize=20` (`pageSize` at most 100) and return:

```json
{ "data": [ … ], "meta": { "page": 1, "pageSize": 20, "total": 42 } }
```

## Catalog

Every category has a **booking mode**, fixed once it has items. It decides which fields and parts its items take:

| Mode | For | Priced | Parts |
|---|---|---|---|
| `STOCK` | hotel room types (need a `hotelId`) | per night | period prices, blocked dates |
| `UNIT` | apartments (always one unit) | per night | period prices, blocked dates |
| `ROUTE` | transportation | per vehicle or trip, by route | routes |
| `ACTIVITY` | safari, water games, tickets | per person, ticket or ride | time slots |
| `INQUIRY` | yacht trips | on request | none: booked on WhatsApp |

- Public pages show only active records. An item also disappears when its category or hotel is hidden, or when it is archived.
- `bookable: false` means the item cannot be booked on the site. Show a WhatsApp button with `whatsappMessage`.
- `fromPrice` is the base price, or a vehicle's cheapest route. `null` means "price on request".
- Deleting an item that has bookings archives it (`200 { "archived": true }`); otherwise it is deleted (`204`).

### Media

`POST /admin/media` takes one `file` (multipart) or a YouTube/Vimeo link (`{ "url": "…" }`). Photos are converted to WebP copies 480, 960 and 1600 px wide, turned upright, and stripped of metadata such as the GPS position. They are never enlarged, so use the keys of `variants` for a `srcset` instead of assuming three sizes. File addresses start with `/uploads/`; put the API origin in front.

Then attach media with `PUT /admin/items/{id}/media` or `PUT /admin/hotels/{id}/media`. Send the whole list in display order; the one marked `isCover` is the cover, else the first.

## Bookings

1. `GET /items/{slug}/availability?from&to` fills the calendar: free units per day (`null` = no limit).
2. `POST /bookings/quote` prices the selection. Call it on every change; it saves nothing.
3. `POST /bookings` books. It checks price and availability again, so handle `409 BOOKING_UNAVAILABLE` by asking for other dates. Two people can never get the last room.

What to send depends on the booking mode: `STOCK` and `UNIT` need `endDate` (and `quantity` rooms); `ACTIVITY` needs `timeSlotId` when the item has time slots; `ROUTE` needs `routeId`, with `roundTrip`, `pickupAddress` and `pickupTime` if wanted. Fields that do not apply are ignored. The form also needs a hidden `website` field that stays empty (a spam trap).

A new booking is `PENDING` and holds its dates until `holdExpiresAt`. The office then confirms it by phone or WhatsApp:

| From | Can become |
|---|---|
| `PENDING` | `CONFIRMED`, `CANCELLED`, or `EXPIRED` by itself when the hold runs out |
| `CONFIRMED` | `COMPLETED`, `CANCELLED`, `NO_SHOW` |

`PENDING` (while held), `CONFIRMED` and `COMPLETED` bookings take up dates; the others free them. A booking keeps the price and the item's name from the moment it was made. The deposit is only information while payment is in cash.

Vehicles have no stock count: the office confirms each trip.

## Reviews and reports

Anyone can review; nothing is public until an admin approves it. The review form has the same hidden `website` field as the booking form, and leaves out `email` and `itemId` when they are empty.

Reports cover bookings by their **start date**, with `from` and `to` both included (the current month by default). Revenue counts only `CONFIRMED` and `COMPLETED` bookings. `bookings.csv` is the one endpoint that does not answer JSON: it is a UTF-8 file for Excel. Text that looks like a formula gets a leading apostrophe, so a customer cannot plant one.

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
| GET | `/settings/public` | — | Contact details and booking settings for the site |
| GET | `/categories` | — | Active categories |
| GET | `/categories/{slug}` | — | A category and a page of its items (search, price filter) |
| GET | `/hotels` | — | Active hotels |
| GET | `/hotels/{slug}` | — | A hotel and its room types |
| GET | `/items/{slug}` | — | An item's page |
| GET | `/items/{slug}/availability` | — | What is free, day by day |
| POST | `/bookings/quote` | — | Price a booking |
| POST | `/bookings` | — | Book |
| GET | `/reviews` | — | Approved reviews, newest first (`featured`, paging) |
| GET | `/reviews/summary` | — | Average, count and how many of each rating |
| POST | `/reviews` | — | Send a review; it waits for approval |
| POST | `/payments/{provider}/webhook` | provider signature | A payment result from Paymob or Fawry |
| POST | `/admin/auth/login` | — | Sign in |
| POST | `/admin/auth/refresh` | refresh cookie | New tokens |
| POST | `/admin/auth/logout` | — | Sign out |
| GET | `/admin/auth/me` | admin | The signed-in admin |
| GET | `/admin/admins` | admin | List admins |
| POST | `/admin/admins` | admin | Add an admin |
| PATCH | `/admin/admins/{id}` | admin | Rename an admin or change their password |
| DELETE | `/admin/admins/{id}` | admin | Remove an admin |
| GET, PUT | `/admin/settings` | admin | Site settings |
| GET, POST | `/admin/categories` | admin | List, add |
| GET, PATCH, DELETE | `/admin/categories/{id}` | admin | Read, edit, delete an empty one |
| GET, POST | `/admin/hotels` | admin | List, add |
| GET, PATCH, DELETE | `/admin/hotels/{id}` | admin | Read, edit, delete one without rooms |
| PUT | `/admin/hotels/{id}/media` | admin | Set its photos |
| GET, POST | `/admin/items` | admin | List (filters, paging), add |
| GET, PATCH, DELETE | `/admin/items/{id}` | admin | Read, edit, delete or archive |
| POST | `/admin/items/{id}/duplicate` | admin | Copy |
| PUT | `/admin/items/{id}/media` | admin | Set its photos |
| GET, POST | `/admin/items/{id}/routes`, `/slots`, `/price-rules`, `/blocks` | admin | An item's parts |
| PATCH, DELETE | `/admin/routes/{id}`, `/admin/slots/{id}`, `/admin/price-rules/{id}`, `/admin/blocks/{id}` | admin | Edit, delete one part |
| GET, POST | `/admin/media` | admin | Library, upload |
| PATCH, DELETE | `/admin/media/{id}` | admin | Alt text, delete unused |
| GET, POST | `/admin/bookings` | admin | List (filters, search, paging), enter a phone booking |
| GET, PATCH | `/admin/bookings/{id}` | admin | Read, edit notes, deposit and payment status |
| POST | `/admin/bookings/{id}/status` | admin | Confirm, cancel, complete, no-show |
| POST | `/admin/bookings/{id}/extend-hold` | admin | Hold the dates longer |
| GET | `/admin/calendar` | admin | Rooms and apartments with bookings, blocks and free units |
| GET | `/admin/reviews` | admin | Every review, newest first (`status`, paging) |
| PATCH, DELETE | `/admin/reviews/{id}` | admin | Approve, reject, feature, reply, edit; delete |
| GET | `/admin/dashboard/counters` | admin | Pending bookings and reviews, starts today and in the next 7 days |
| GET | `/admin/reports/summary` | admin | Bookings, revenue, occupancy, top items and nationalities for a period |
| GET | `/admin/reports/bookings.csv` | admin | The period's bookings as a file for Excel |
