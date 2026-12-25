# Phoenix Travel Website — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan phase by phase. Steps use checkbox (`- [ ]`) syntax for tracking. Each phase ends in a working, tested, pushed state.

**Goal:** Build the Phoenix Travel bilingual (AR/EN) tourism website: a marketing site with online booking for 7 service types, moderated reviews, and a hidden admin dashboard. It runs locally in Docker and is published to a public GitHub repo.

**Architecture:** Three top-level folders. `database/` owns the Prisma schema, every migration and a full SQL snapshot, so the database can be rebuilt from files at any time. `backend/` is a Node.js + Express REST API in MVC form (routes → controllers → services → models), using Prisma on a `pg` connection pool. `frontend/` is a Next.js App Router site with `/ar` and `/en` URLs. It talks to the API through a same-origin `/api` rewrite and contains both the public site and the dashboard. All three run in Docker Compose.

**Tech Stack:** PostgreSQL 17 · Prisma ORM (current major) with `@prisma/adapter-pg` · Node.js 22 LTS · Express 5 · zod · vitest + supertest · Next.js (current major, App Router) · React 19 · CSS Modules + design tokens · Leaflet/OpenStreetMap · sharp · Docker Compose.

**Spec:** [`docs/REQUIREMENTS.md`](REQUIREMENTS.md) (v0.2). Requirement IDs such as `APT-05` refer to that file.

**Reference project:** BrightSmile (`D:\Work\Agent`) is the house style. Copy its conventions: plain-JS ESM, `[lang]` routing with JSON dictionaries and `proxy.js`, the `lib/motion` animation toolkit and the `components/fx` effects, and the Express layout with `config / controllers / models / routes / services / validators / middlewares / views`.

---

## Global Constraints

- **Language:** JavaScript (ESM, `"type": "module"`) everywhere. No TypeScript, matching BrightSmile.
- **Runtime:** Node.js 22 LTS. PostgreSQL 17 (`postgres:17-alpine` image).
- **Folders at repo root:** `frontend/`, `backend/`, `database/`, `docs/`. Nothing app-specific lives at the root except `docker-compose.yml`, `.env.example`, `.gitignore`, `README.md`.
- **Database changes:** every change is a Prisma migration in `database/prisma/migrations/`, and `database/schema.sql` is regenerated in the same commit (`npm run db:migrate` does both). Nobody edits the database by hand.
- **Secrets:** only in `.env`, which is git-ignored. `.env.example` lists every variable with a safe dummy value. **The repo is public:** never commit real passwords, tokens or keys.
- **Git identity:** commits are authored by the repo owner (`Zeiad`). **No AI attribution anywhere**: no `Co-Authored-By` trailers, no "Generated with" lines in commits, PRs or code comments. Code comments explain the code; they never mention who wrote it.
- **API:** everything under `/api/v1`. JSON only. Error shape `{ "error": { "code": "SNAKE_CASE", "message": "…", "details": … } }`. Paginated lists return `{ "data": [...], "meta": { "page", "pageSize", "total" } }`.
- **Money:** EGP only (`PAY-06`). Stored as `Decimal(10,2)`. No floats in price maths: use integer piastres or Prisma `Decimal` in calculations.
- **Dates:** booking dates are calendar dates (`@db.Date`, `YYYY-MM-DD`) in the **Africa/Cairo** day. Ranges are **[start, end)**: the check-out date is not a booked night.
- **Timestamps:** `DateTime` columns hold UTC. The pg pool pins every session to `TimeZone=UTC`, so raw SQL may compare them with `now()`. SQL never uses `CURRENT_DATE` for a booking date; the backend's `cairoToday()` decides it.
- **Translatable content:** interface text (labels, buttons, menus) and the static page copy live in the frontend dictionaries `ar.json` / `en.json` (decisions D1, D3). Text the admin types is stored as JSONB `LocalizedText = { "ar": "…", "en": "…" }`. The language list is config (`SUPPORTED_LANGS` in the backend, `i18n/config.js` in the frontend), so adding a language needs no schema change (`I18N-03`). The public API resolves text to the requested language with fallback to `en` (`I18N-06`).
- **Locales:** `ar` (RTL) and `en` (LTR). The root URL picks the locale from the cookie, then Accept-Language, then `en`. The dashboard defaults to `ar`.
- **Booking hold:** default `24` hours (setting `booking.holdHours`) (`BKG-02`).
- **Admin URL:** hidden path from env `ADMIN_PATH`. The internal `/admin` route returns 404 when reached directly (`ADM-01`).
- **Admin auth:** JWT access token (HS256, `JWT_ACCESS_SECRET`, 15 min) plus an opaque refresh token (7 days) whose SHA-256 is the only thing stored (`RefreshToken`). Both travel in `httpOnly` cookies (decision D2).
- **Uploads:** images up to `10 MB` (converted to WebP variants 480/960/1600 px). Videos up to `100 MB` (MP4/WebM), or a YouTube/Vimeo URL instead.
- **Motion:** every animation respects `prefers-reduced-motion`.
- **Accessibility:** WCAG 2.1 AA basics (`NFR-30`).

## Review Focus

The five failure modes most likely to hurt real users. Each has a pinned test in the task that owns the code.

1. **Two people book the last room/night at the same moment.** Exactly one succeeds; the other gets `409 BOOKING_UNAVAILABLE`. *(Test: P5-T3 `concurrent bookings for last unit: one 201, one 409`.)*
2. **Back-to-back stays.** A stay checking out on 10 Aug and another checking in on 10 Aug do not conflict. A booking made at 23:30 Cairo time does not shift a day. *(Tests: P5-T1 `checkout day is free for next checkin`, `cairoToday at 23:30 Cairo`.)*
3. **An expired pending hold** releases the room even if the expiry job hasn't run yet. *(Test: P5-T1 `expired pending hold does not count`.)*
4. **The admin changes a price or hides or deletes an item** after people booked it. Existing bookings keep their price and item name, and still display. *(Tests: P5-T2 `booking total unchanged after price edit`; P4-T4 `delete item with bookings archives it`.)*
5. **A translation is missing, or an upload is far too big.** The site falls back to English and never shows blank text. A 200 MB video is rejected with a clear message, not a crash. *(Tests: P2-T2 `localize falls back to en`; P4-T5 `upload over limit returns 413 FILE_TOO_LARGE`.)*

---

## Target Repository Layout

```
phoenix-travel/
├── README.md                     # what it is, how to run (Docker / local), links to docs
├── docker-compose.yml            # db, backend, frontend
├── .env.example                  # every variable, dummy values
├── .gitignore
├── docs/
│   ├── REQUIREMENTS.md           # the spec
│   ├── IMPLEMENTATION_PLAN.md    # this file
│   └── API.md                    # human guide to the API (auth, errors, endpoint index)
├── database/
│   ├── README.md                 # how to migrate, snapshot, restore, reset
│   ├── prisma/
│   │   ├── schema.prisma         # THE schema (single source of truth)
│   │   └── migrations/           # every change, in order (Prisma migrate)
│   ├── schema.sql                # full SQL snapshot of the current schema (generated)
│   └── docker-init/
│       └── 01-create-test-db.sql # creates phoenix_test next to phoenix
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── prisma.config.*           # points Prisma at ../database/prisma
│   ├── docs/openapi.yaml         # OpenAPI 3.1 spec, served at /api/docs
│   ├── src/
│   │   ├── server.js             # starts HTTP, graceful shutdown, hold-expiry job
│   │   ├── app.js                # builds the Express app (exported for tests)
│   │   ├── config/env.js         # zod-validated environment
│   │   ├── db/prisma.js          # PrismaClient on a pg Pool (size from env)
│   │   ├── db/seed/              # seed.js + data/*.js + assets/ (images from Drive)
│   │   ├── models/               # data access only (Prisma queries), one file per entity
│   │   ├── services/             # business logic (availability, pricing, booking, …)
│   │   │   └── payments/         # provider registry: cash, paymob (stub), fawry (stub)
│   │   ├── controllers/          # HTTP in/out: validate → call service → render view
│   │   ├── views/                # JSON presenters (localize, hide private fields)
│   │   ├── routes/               # public/*.routes.js, admin/*.routes.js, index.js
│   │   ├── validators/           # zod schemas per resource
│   │   ├── middlewares/          # auth, validate, errors, rateLimit, upload, lang
│   │   └── utils/                # httpError, dates, money, localized, csv, slug
│   ├── scripts/                  # create-admin.js, db-snapshot.js
│   └── tests/
│       ├── unit/                 # pure logic (pricing, dates, availability maths)
│       └── integration/          # supertest against phoenix_test
└── frontend/
    ├── Dockerfile
    ├── package.json
    ├── next.config.mjs           # /api + /uploads rewrites to backend
    ├── proxy.js                  # locale redirect + hidden admin path rewrite
    ├── i18n/                     # config.js, dictionaries.js, ar.json, en.json
    ├── lib/                      # api/ (server + client fetch), motion/, format.js, seo.js
    ├── components/               # site/, home/, services/, booking/, reviews/, fx/, ui/, admin/
    └── app/
        ├── [lang]/(site)/…       # public pages
        ├── [lang]/admin/…        # dashboard (reached only via ADMIN_PATH)
        ├── sitemap.js
        └── robots.js
```

**Layer rules (backend MVC).** A reviewer rejects code that breaks these.
- **routes** only map URL + method to a controller, with middlewares (`auth`, `validate(schema)`, `rateLimit`).
- **controllers** read `req`, call **one** service function, and pass the result to a **view**. No Prisma and no business rules here.
- **services** hold all business logic. They call **models**, never `req` or `res`. They throw `HttpError` for rule violations.
- **models** are the only files that import the Prisma client. Thin query functions, and they accept an optional `tx` (transaction client).
- **views** turn records into response JSON: localize `LocalizedText`, format money, and drop private fields (e.g. `passwordHash`, a reviewer's email).

---

## Data Model (Prisma) — decided

Revised on 2026-12-19 (REQUIREMENTS §16.2): no `Language`, `Page`, `HeroSlide` or `ContactMessage` tables, and `AdminSession` became `RefreshToken`.

All ids are `String @id @default(cuid())` unless noted. All tables have `createdAt` and `updatedAt`. `LT` means a `Json` column holding `LocalizedText`.

**Enums**
- `BookingMode`: `STOCK` (hotel rooms) · `UNIT` (apartments) · `ROUTE` (transportation) · `ACTIVITY` (safari, water games, aqua park) · `INQUIRY` (yacht, WhatsApp only)
- `PriceUnit`: `PER_NIGHT` · `PER_PERSON` · `PER_TICKET` · `PER_RIDE` · `PER_TRIP` · `PER_VEHICLE`
- `BookingStatus`: `PENDING` · `CONFIRMED` · `COMPLETED` · `CANCELLED` · `NO_SHOW` · `EXPIRED`
- `BookingSource`: `WEBSITE` · `ADMIN`
- `PaymentMethod`: `CASH` · `PAYMOB` · `FAWRY`
- `PaymentStatus`: `UNPAID` · `PAID` · `REFUNDED` · `FAILED`
- `DepositType`: `NONE` · `FIXED` · `PERCENT`
- `ReviewStatus`: `PENDING` · `APPROVED` · `REJECTED`
- `MediaKind`: `IMAGE` · `VIDEO` · `EMBED`

**Models**

| Model | Key fields | Notes |
|---|---|---|
| `AdminUser` | `username @unique`, `passwordHash`, `lastLoginAt?` | bcrypt cost 12 (`USR-03`) |
| `RefreshToken` | `tokenHash @unique`, `adminId`, `expiresAt` | SHA-256 of the refresh token. Rotated on every refresh, deleted on logout, all deleted on a password change. 7-day expiry. |
| `Setting` | `key @id`, `value Json` | Contact info, social links, WhatsApp, hold hours, payment methods (`ADM-41`) |
| `Media` | `kind`, `path` or `url`, `variants Json` ({480,960,1600}), `width`, `height`, `sizeBytes`, `alt LT`, `mime` | `ADM-42` |
| `Category` | `slug @unique`, `bookingMode`, `name LT`, `summary LT`, `description LT`, `coverMediaId?`, `icon?`, `active`, `sortOrder`, `policy LT`, `depositType`, `depositValue Decimal?`, `seo Json` | `SVC-01..03`, `BKG-06` |
| `Hotel` | `slug @unique`, `name LT`, `description LT`, `address LT`, `lat?`, `lng?`, `stars?`, `facilities Json`, `active`, `sortOrder` + `HotelMedia` join | `HTL-00` |
| `Item` | `categoryId`, `hotelId?`, `slug @unique`, `name LT`, `summary LT`, `description LT`, `included Json` (`{ar:[…],en:[…]}`), `excluded Json`, `address LT`, `lat?`, `lng?`, `basePrice Decimal?`, `childPrice Decimal?`, `priceUnit`, `availableFrom Date?`, `availableTo Date?`, `stockQuantity Int @default(1)`, `capacity Int?`, `minNights Int @default(1)`, `checkInTime?`, `checkOutTime?`, `whatsappOnly Boolean @default(false)`, `details Json` (mode-specific display fields, validated by zod per mode), `policy LT?`, `depositType?`, `depositValue?`, `active`, `featured`, `archivedAt?`, `sortOrder`, `seo Json` + `ItemMedia` join (`sortOrder`, `isCover`) | One table for every service item. Mode-specific display fields go in `details`; fields that business logic reads are columns. |
| `PriceRule` | `itemId`, `startDate Date`, `endDate Date` (exclusive), `price Decimal`, `label?` | Period price overrides (`APT-06`) |
| `AvailabilityBlock` | `itemId`, `startDate`, `endDate` (exclusive), `quantity Int`, `note?` | Offline sales / maintenance (`HTL-06`) |
| `Route` | `itemId` (the vehicle type), `from LT`, `to LT`, `price Decimal`, `roundTripPrice Decimal?`, `active`, `sortOrder` | `TRN-02`, `TRN-06` |
| `TimeSlot` | `itemId`, `startTime` (`HH:MM`), `label LT?`, `active`, `sortOrder` | Activity start times (`SAF-03`). No slots means one per day. |
| `Booking` | `seq Int @unique @default(autoincrement())`, `reference @unique` (`PX-2027-00042`), `itemId`, `source`, `status`, `startDate Date`, `endDate Date?`, `timeSlotId?`, `routeId?`, `roundTrip`, `pickupAddress?`, `pickupTime?`, `quantity Int @default(1)`, `adults Int`, `children Int`, `customerName`, `customerPhone`, `phoneIsWhatsapp`, `customerEmail?`, `nationality?`, `notes?`, `internalNotes?`, `itemSnapshot Json` (name LT, category, mode, unit), `priceBreakdown Json`, `totalPrice Decimal`, `depositAmount Decimal`, `depositReceived Boolean`, `paymentMethod`, `paymentStatus`, `holdExpiresAt?`, `confirmedAt?`, `cancelledAt?` | `@@index([itemId, startDate, endDate])`, `@@index([status, holdExpiresAt])` |
| `Payment` | `bookingId`, `provider`, `amount`, `status`, `providerRef?`, `raw Json` | Ready for Paymob/Fawry (`PAY-03`) |
| `Review` | `name`, `country` (ISO-2), `email?`, `rating Int` (1–5), `comment`, `itemId?`, `categoryId?`, `status`, `featured`, `reply?`, `repliedAt?`, `ipHash`, `moderatedAt?` | `REV-*` |

**Availability rule (decided).**
- A booking **holds inventory** when `status = CONFIRMED`, or when `status = PENDING AND holdExpiresAt > now()`.
- `STOCK` and `UNIT` use the same nightly engine. For a `UNIT` item, `stockQuantity` is always 1.
- `ACTIVITY` counts people (`adults + children`), or `quantity` for `PER_TICKET`/`PER_RIDE`, per date and slot, against `capacity`. A `null` capacity means unlimited.
- `ROUTE` has no capacity check; the admin confirms.
- `INQUIRY`, and any item with `whatsappOnly`, cannot be booked: the API returns `422 BOOKING_NOT_ALLOWED`.

**Status transitions (decided).**
- `PENDING → CONFIRMED | CANCELLED | EXPIRED`
- `CONFIRMED → COMPLETED | CANCELLED | NO_SHOW`
- Every other status is final.

---

## Phases Overview

| Phase | Name | Delivers | Requirements |
|---|---|---|---|
| **P0** | Repository & tooling | Public GitHub repo, folders, Compose with Postgres, env files | NFR-40 |
| **P1** | Database | Full schema, migrations, SQL snapshot, restore docs, seed data | §13, all data reqs |
| **P2** | Backend foundation | Express MVC skeleton, pool, errors, i18n resolver, Swagger, tests, Docker | NFR-20/21, I18N-06 |
| **P3** | Admin auth | JWT login/refresh/logout, admin accounts CRUD, rate limiting | USR-02/03, ADM-01/02/05 |
| **P4** | Catalog API | Settings, categories, hotels, items, routes, slots, price rules, blocks, media upload | SVC-*, HTL-*, APT-*, TRN-*, YCH-*, SAF-*, WTR-*, AQP-*, ADM-10..13, 40..42 |
| **P5** | Booking engine | Availability, pricing, quote, booking (locked), holds and expiry, admin bookings, calendar, payments registry | BKG-*, PAY-*, ADM-20..24 |
| **P6** | Reviews, reports | Review submit + moderation, counters, reports, CSV | REV-*, ADM-30/51, RPT-* |
| **P7** | Frontend foundation | Next app, `/ar` `/en`, proxy, dictionaries, design system, layout, motion toolkit, API client | I18N-*, GLB-*, BRD-* |
| **P8** | Public site | Home, services, listings, item pages, booking flow, reviews, about, contact, legal, SEO | HOME-*, SVCP-*, ABT-*, CNT-*, NFR-10..12 |
| **P9** | Dashboard UI | Hidden login, shell, overview, bookings, calendar, catalog editors, reviews, settings, admins, reports | ADM-*, RPT-* |
| **P10** | Docker, QA & release | All-in-Docker, e2e smoke, performance/a11y/security pass, CI, README, `v1.0.0` | NFR-* |

**Order:** P0 → P1 → P2 → P3 → P4 → P5 → P6 finishes the API, with docs written alongside each endpoint. P7 → P8 → P9 build the UI on that finished API. P10 hardens and releases.

**Git flow.** One branch per phase (`phase/1-database`, …), pushed to GitHub, with a PR into `main` (description lists what was done and how it was verified). Merge after the phase's checks pass and the owner reviews. Tag `v1.0.0` at the end of P10.

**Definition of done for every phase:**
- All of the phase's tests pass (`npm test` in `backend/`; `npm run build` + lint in `frontend/`).
- Endpoints added in the phase are documented in `openapi.yaml` (the route-coverage test passes).
- `database/schema.sql` is in sync, if the schema changed.
- The README is updated if run steps changed.
- The phase branch is pushed and the PR is opened.

---

## P0 — Repository & Tooling

### Task P0-T1: Repo skeleton + GitHub
**Files:** `.gitignore`, `README.md`, `.env.example`, `docker-compose.yml`, `database/docker-init/01-create-test-db.sql`, `docs/` (move existing docs in).

- [ ] `git init`, default branch `main`. Confirm `git config user.name` = `Zeiad`.
- [ ] `.gitignore`: `node_modules/`, `.env`, `.env.*` (except `.env.example`), `.next/`, `coverage/`, `backend/uploads/`, `*.log`, OS junk.
- [ ] `.env.example` with dummy values:
  - `POSTGRES_USER=phoenix`, `POSTGRES_PASSWORD=change-me`, `POSTGRES_DB=phoenix`, `POSTGRES_PORT=5432`
  - `DATABASE_URL=postgresql://phoenix:change-me@localhost:5432/phoenix`
  - `DATABASE_URL_TEST=postgresql://phoenix:change-me@localhost:5432/phoenix_test`
  - `DB_POOL_MAX=10`
  - `BACKEND_PORT=4000`, `FRONTEND_PORT=3000`
  - `FRONTEND_ORIGIN=http://localhost:3000`, `API_INTERNAL_URL=http://localhost:4000`
  - `JWT_ACCESS_SECRET=change-me-32-chars-min`, `ADMIN_PATH=control-change-me`
  - `UPLOAD_DIR=./uploads`
  - `PAYMOB_API_KEY=`, `PAYMOB_INTEGRATION_ID=`, `PAYMOB_HMAC_SECRET=`, `FAWRY_MERCHANT_CODE=`, `FAWRY_SECURITY_KEY=` (empty means disabled)
- [ ] `docker-compose.yml` with service `db` (`postgres:17-alpine`, named volume `pgdata`, healthcheck `pg_isready`, mounts `database/docker-init` to `/docker-entrypoint-initdb.d`). `backend` and `frontend` services come in P2/P7.
- [ ] Create a `.env` from the example locally (not committed).
- [ ] `docker compose up -d db`. **Verify:** `docker compose exec db psql -U phoenix -c '\l'` lists `phoenix` and `phoenix_test`.
- [ ] Create a public repo: `gh repo create phoenix-travel --public --source . --push` (the first commit `chore: project skeleton` includes the docs).
- [ ] **Verify:** the repo page shows README, docs and compose, and no `.env`.

---

## P1 — Database

### Task P1-T1: Prisma setup pointing at `database/`
**Files:** `backend/package.json`, `backend/prisma.config.*`, `database/prisma/schema.prisma`, `database/README.md`, `backend/scripts/db-snapshot.js`.

- [ ] `npm init` in `backend/` (`"type": "module"`). Install `prisma` (dev), `@prisma/client`, `@prisma/adapter-pg`, `pg`, `dotenv`.
- [ ] **Read the current Prisma docs first** (generator name, `prisma.config` format, driver-adapter setup); the API changed between majors. Configure the schema path to `../database/prisma/schema.prisma` and the migrations path to `../database/prisma/migrations`.
- [ ] npm scripts:
  - `db:migrate` = `prisma migrate dev` then `node scripts/db-snapshot.js`
  - `db:deploy` = `prisma migrate deploy`
  - `db:reset` = `prisma migrate reset --force`
  - `db:seed` = `node src/db/seed/seed.js`
  - `db:snapshot` = `node scripts/db-snapshot.js`
  - `db:studio` = `prisma studio`
- [ ] `db-snapshot.js` runs `prisma migrate diff --from-empty --to-schema <schema> --script` and writes `database/schema.sql` with a header comment (generated, do not edit, date).

### Task P1-T2: Full schema + first migration
**Files:** `database/prisma/schema.prisma`, `database/prisma/migrations/*_init/`, `database/schema.sql`.

- [ ] Write every enum and model from **Data Model** above, with relations, `onDelete` rules, indexes and `@db.Date` / `@db.Decimal(10,2)` types.
  - `onDelete` rules: `Item → Booking` is `Restrict` (items with bookings are archived, never hard-deleted); join tables `Cascade`; `Review.itemId` is `SetNull`; `Booking.timeSlotId` is `Restrict` (capacity is counted per slot, so a booked slot is deactivated, never deleted).
- [ ] `npm run db:migrate -- --name init`. **Verify:** the migration folder exists and `schema.sql` contains `CREATE TABLE "Booking"`.
- [ ] **Verify restore from files:** drop and recreate a scratch DB, then run `psql < database/schema.sql` into it. It must succeed with 0 errors. Document this in `database/README.md` (sections: Migrate · Snapshot · Restore from migrations · Restore from schema.sql · Reset dev DB · Backup/restore data with `pg_dump`).
- [ ] Commit `feat(db): initial schema`.

### Task P1-T3: Seed data
**Files:** `backend/src/db/seed/seed.js`, `backend/src/db/seed/data/*.js`, `backend/src/db/seed/assets/*`, `backend/scripts/create-admin.js`.

**Produces:** a dev database matching REQUIREMENTS §13. The seed is safe to re-run. Base data (settings) is created when missing and never overwritten. Starter content (categories, items, media, sample reviews) loads once per database, guarded by the setting `system.starterContentSeededAt`, so a re-run never restores something an admin deleted.

- [ ] Settings:
  - `contact.phone` = `+201112404347`, `contact.whatsapp` = `+201112404347`
  - `contact.email` = `""`, `contact.address` = LT placeholder, `contact.map` = Marsa Matrouh centre (31.3543, 27.2373)
  - `social` = `{facebook:"",instagram:"",tiktok:"",youtube:""}`
  - `booking.holdHours` = `24`
  - `payments.enabled` = `["CASH"]`
  - `brand.name` = LT "Phoenix Travel" / "فونكس ترافل"
- [ ] Categories (slug · mode · active):
  - `hotels` · STOCK · **inactive** (HTL-0A)
  - `apartments` · UNIT
  - `transportation` · ROUTE
  - `yacht-trips` · INQUIRY
  - `safari` · ACTIVITY
  - `water-games` · ACTIVITY
  - `aqua-park` · ACTIVITY
  - Every category gets AR/EN names and summaries, plus the default policy text from BKG-06. Apartments also get `depositType FIXED 500`.
- [ ] Items, all with placeholder prices:
  - 3 apartments: Panorama Beach 502, Lido Class apt 7, Green Building floor 5. `PER_NIGHT`, base 600/700/800 EGP, a 1–31 Aug price rule at 1,100 EGP, check-in 09:00.
  - 5 vehicle types: taxi, small car, Tonaya (small microbus), microbus, large bus. 3 sample routes each.
  - 1 yacht trip (INQUIRY), whose included list comes from the existing flyer.
  - 1 safari (19:00 slot, adult 900 / child 600). Its included list comes from the flyer (transport, camp entry, beach buggy, abu-mardam Bedouin dinner, tea and zarda, tents, fire show, Africano show, kids' clown).
  - 3 water games: parasailing, water car, rotating ride (`PER_RIDE`).
  - 1 aqua park (Wawa Land, `PER_TICKET`, adult/child).
- [ ] Hero slide and page copy (home overview, why-Matrouh, about, contact, terms, privacy) is kept in `docs/content/` as starting copy for the static frontend (P8), not seeded (decision D3).
- [ ] Media: download the selected Drive photos (logo PNG, 4–6 per apartment, safari, aqua park, water games) into `assets/drive/`. The seed copies them through the media pipeline (P4-T5) **or**, before P4, as plain files with `variants` = original.
- [ ] 6 sample approved reviews (marked as samples in `internalNote`, deletable) and 2 pending.
- [ ] `create-admin.js`: `node scripts/create-admin.js <username>` prompts for a password and upserts an `AdminUser`. Also used by the seed when `SEED_ADMIN_USERNAME` / `SEED_ADMIN_PASSWORD` env vars are set.
- [ ] **Verify:** `npm run db:reset` (it runs the seed) finishes. `npm run db:studio` shows 7 categories and 14 items.
- [ ] Commit, push branch `phase/1-database`, open PR.

---

## P2 — Backend Foundation

### Task P2-T1: Express app skeleton
**Files:** `src/server.js`, `src/app.js`, `src/config/env.js`, `src/db/prisma.js`, `src/routes/index.js`, `src/routes/public/health.routes.js`, `src/controllers/health.controller.js`, `src/middlewares/{errors.js,notFound.js,validate.js,lang.js,rateLimit.js}`, `src/utils/httpError.js`, `tests/integration/health.test.js`, `vitest.config.js`, `tests/setup/db.js`.

**Produces:**
- `createApp() -> express.Application` from `app.js`. It installs helmet, CORS (`FRONTEND_ORIGIN`, credentials), `express.json({ limit: '1mb' })`, cookie parsing (`cookie-parser`), the `lang` middleware, `/uploads` static, routes under `/api/v1`, `/api/docs`, then 404 and errors.
- `prisma` singleton in `db/prisma.js` (already created in P1; P2 switches it to the validated env): a `pg.Pool` with `max = DB_POOL_MAX`, `idleTimeoutMillis 30000`, `connectionTimeoutMillis 5000`, a 15 s statement timeout and `options: '-c TimeZone=UTC'`, passed to `new PrismaPg(pool, { disposeExternalPool: true })` so `$disconnect()` closes the pool.
- `class HttpError extends Error { constructor(status, code, message, details) }` plus helpers `badRequest`, `unauthorized`, `notFound`, `conflict`, `unprocessable`, `tooLarge`.
- `validate({ body?, query?, params? })` middleware runs zod schemas and puts parsed values on `req.valid`. Failures return `400 VALIDATION_FAILED` with field details.
- `lang` middleware sets `req.lang` from `?lang=`, then `Accept-Language`, then `en`, limited to `SUPPORTED_LANGS` (`['en','ar']`, in `config/env.js`).
- `server.js` loads env, calls `createApp()`, `listen(BACKEND_PORT)`, and on SIGTERM/SIGINT closes the server and runs `prisma.$disconnect()`.

- [ ] Test `GET /api/v1/health → 200 { status: 'ok', db: 'ok' }` (runs `SELECT 1`). Test unknown route → `404 NOT_FOUND` in the error shape. Test a thrown `HttpError(409,'X')` → `409 { error: { code: 'X' } }`. A non-HttpError → `500 INTERNAL_ERROR`, with no stack trace in production. Test `db session is UTC` (`current_setting('TimeZone') = 'UTC'`).
- [ ] Test harness: integration tests use `DATABASE_URL_TEST`. `tests/setup/db.js` runs `prisma migrate deploy` against it once per run (Prisma 7 removed `--skip-seed`, and blocks `migrate reset` when an AI agent runs it). It exports `resetData()`, which runs `TRUNCATE … RESTART IDENTITY CASCADE` on every app table between files.
- [ ] Commit.

### Task P2-T2: i18n helpers, views and utils
**Files:** `src/utils/localized.js`, `src/utils/dates.js`, `src/utils/money.js`, `src/utils/slug.js`, `tests/unit/{localized,dates,money}.test.js`.

**Produces:**
- `localize(lt, lang, fallback = 'en') -> string`: returns `lt[lang]`; if that is empty, `lt[fallback]`; otherwise the first non-empty value; otherwise `''`.
- `localizedSchema(requiredLocales = SUPPORTED_LANGS)`: a zod schema for LT input. Non-empty strings are required for the given locales; extra known locales are allowed.
- `cairoToday() -> 'YYYY-MM-DD'`, `parseDateOnly(s) -> Date (UTC midnight)`, `eachNight(start, end) -> string[]`, `nightsBetween(start, end) -> number`, `rangesOverlap(aStart, aEnd, bStart, bEnd) -> boolean` (half-open).
- `money(n) -> Prisma.Decimal`, `sumMoney([...])`, `formatEGP(decimal) -> '1,250.00'`.
- [ ] Unit tests:
  - `localize falls back to en`
  - `localize returns first non-empty when en missing`
  - `eachNight('2027-08-08','2027-08-10') → ['2027-08-08','2027-08-09']`
  - `checkout day is free for next checkin` (`rangesOverlap('08-08','08-10','08-10','08-12') === false`)
  - `cairoToday at 23:30 Cairo` (fake timers at 2027-07-01T20:30Z gives `'2027-07-01'`; at 21:30Z gives `'2027-07-02'`; Cairo is UTC+3 in summer)
  - `money avoids float error` (0.1 + 0.2 = 0.30)
- [ ] Commit.

### Task P2-T3: API docs infrastructure + Docker
**Files:** `backend/docs/openapi.yaml`, `src/routes/docs.routes.js`, `tests/integration/openapi-coverage.test.js`, `backend/Dockerfile`, `.dockerignore`, `docker-compose.yml` (add `backend`), `docs/API.md`.

- [ ] `openapi.yaml` (OpenAPI 3.1): info, servers, the `adminAuth` security scheme (JWT in the `px_at` cookie, or `Authorization: Bearer`), shared components (`Error`, `PageMeta`, `LocalizedText`), and the health path. Served with `swagger-ui-express` at `/api/docs` (and the raw file at `/api/docs/openapi.yaml`).
- [ ] **Coverage test:** walk the Express router stack and collect every `METHOD /api/v1/...` route. Assert that each one exists in `openapi.yaml`, with Express `:id` mapped to OpenAPI `{id}`. Every later phase keeps this test green.
- [ ] `docs/API.md`: base URL, languages (`?lang`), auth (JWT access + refresh tokens, login/refresh/logout flow), error codes table, pagination, and a link to Swagger.
- [ ] Dockerfile: multi-stage `node:22-alpine`. Build context = **repo root** (it needs `database/prisma`). Steps: `npm ci`, `prisma generate`, and at start `prisma migrate deploy && node src/server.js`. Uploads go to a named volume.
- [ ] Compose `backend` service: `depends_on: db (healthy)`, `env_file: .env`, `DATABASE_URL` pointing at host `db`.
- [ ] **Verify:** `docker compose up -d --build backend`, then `curl localhost:4000/api/v1/health` returns `ok`, and `localhost:4000/api/docs` renders.
- [ ] Commit, push `phase/2-backend-foundation`, PR.

---

## P3 — Admin Authentication & Accounts

### Task P3-T1: Login, refresh, logout, me (JWT)
**Files:** `src/models/adminUser.model.js`, `src/models/refreshToken.model.js`, `src/services/auth.service.js`, `src/utils/tokens.js`, `src/controllers/admin/auth.controller.js`, `src/routes/admin/auth.routes.js`, `src/middlewares/requireAdmin.js`, `src/validators/auth.validators.js`, `src/views/admin.view.js`, `tests/integration/auth.test.js`.

**Produces:**
- `tokens.signAccess(admin) -> string`: JWT HS256 (`jsonwebtoken`), payload `{ sub: admin.id, username }`, `expiresIn` `ACCESS_TOKEN_TTL` (default `15m`), secret `JWT_ACCESS_SECRET` (min 32 chars, checked at start).
- `tokens.verifyAccess(token) -> { sub, username } | null`.
- `tokens.newRefreshToken() -> { token, tokenHash }`: 32 random bytes (base64url); `tokenHash` = SHA-256 hex.
- `auth.service.login(username, password) -> { accessToken, refreshToken, admin }`: bcrypt compare (constant-time path even for an unknown user), stores a `RefreshToken` row (`REFRESH_TOKEN_DAYS`, default 7), updates `lastLoginAt`.
- `auth.service.refresh(refreshToken) -> { accessToken, refreshToken, admin }`: finds the row by hash; missing or expired → `401 INVALID_REFRESH_TOKEN`. Otherwise deletes that row and creates a new one in one transaction (rotation).
- `auth.service.logout(refreshToken)`: deletes the row; unknown tokens are ignored.
- `requireAdmin` middleware (`src/middlewares/requireAdmin.js`, which in P2 rejects everyone): takes the access token from `Authorization: Bearer` or the `px_at` cookie, verifies it, and loads the admin (so a deleted admin is locked out at once). Sets `req.admin`, otherwise `401 UNAUTHENTICATED`.
- Cookies, all `httpOnly`, `sameSite: 'lax'`, `secure` in production:
  - `px_at`: the access token, `path: '/'`, `maxAge` 15 min.
  - `px_rt`: the refresh token, `path: '/api/v1/admin/auth'` (so it is only sent to login/refresh/logout), `maxAge` 7 days.
- Routes:
  - `POST /api/v1/admin/auth/login`, rate-limited to 5 per 15 min per IP+username (`429 TOO_MANY_ATTEMPTS`). Sets both cookies and also returns `{ admin, accessToken, expiresIn }` for API clients and Swagger.
  - `POST /api/v1/admin/auth/refresh`: reads `px_rt`, sets both cookies again.
  - `POST /api/v1/admin/auth/logout`: deletes the refresh row and clears both cookies.
  - `GET /api/v1/admin/auth/me`
- Mounting: the auth routes go in `routes/index.js` on the `/admin` router **before** `admin.use(requireAdmin())`; every other admin module goes in `ADMIN_MODULES`, behind the guard. Test: `every /admin route except login/refresh/logout → 401 without a token`.
- The login limiter keys on IP + username with `ipKeyGenerator(req.ip)` (express-rate-limit v8 rejects a key generator that reads `req.ip` raw).
- The dashboard (P9) calls `refresh` when an admin request returns 401, then retries once; if refresh fails it still retries the original request once (another tab may have refreshed at the same moment: a failed refresh leaves the cookies alone), and only then goes to the login page.
- A job (with the hold-expiry job in P5-T3) deletes expired `RefreshToken` rows.
- [ ] Tests:
  - `login with correct password sets both cookies and returns admin without passwordHash`
  - `wrong password → 401 INVALID_CREDENTIALS (same message as unknown user)`
  - `6th attempt → 429`
  - `me without token → 401`; `me with Bearer token → 200`; `me with expired access token → 401`
  - `refresh rotates: new cookie works, the old refresh token → 401`
  - `logout: refresh token no longer works`
  - `deleted admin's access token → 401`
- [ ] Mutating admin routes accept only `application/json` or `multipart/form-data`. With SameSite=Lax cookies, that is the CSRF defence. Test: `form-urlencoded POST to admin route → 415`.
- [ ] Document the paths in OpenAPI. Commit.

### Task P3-T2: Admin accounts CRUD
Any logged-in admin can create another admin (ADM-05).

**Files:** `src/services/adminUser.service.js`, `src/controllers/admin/adminUsers.controller.js`, `src/routes/admin/adminUsers.routes.js`, `tests/integration/adminUsers.test.js`.

- Routes:
  - `GET /admin/admins`
  - `POST /admin/admins` (`{ username, password }`; password min 8 characters)
  - `PATCH /admin/admins/:id` (`{ username?, password? }`)
  - `DELETE /admin/admins/:id`
- [ ] Tests:
  - `create admin then login as it`
  - `duplicate username → 409 USERNAME_TAKEN`
  - `cannot delete yourself → 422`
  - `cannot delete last admin → 422 LAST_ADMIN`
  - `changing password deletes that admin's refresh tokens`
- [ ] OpenAPI. Commit, push `phase/3-auth`, PR.

---

## P4 — Catalog API (public read + admin CRUD)

Every resource follows the same pattern: `models/x.model.js` → `services/x.service.js` → `controllers/{public,admin}/x.controller.js` → `routes/{public,admin}/x.routes.js` → `views/x.view.js` → `validators/x.validators.js` → tests → OpenAPI.

**Public views** localize every LT with `req.lang` and show only `active`, non-archived records. **Admin views** return raw LT objects and everything.

### Task P4-T1: Settings
Languages, pages and hero slides are frontend config and static content (decisions D1, D3), so they have no API.
- Public route `GET /settings/public` (contact, social with **empty values removed** (CNT-04), whatsapp, map, hours, enabled payment methods, brand).
- Admin routes `GET|PUT /admin/settings` (allow-list of keys, each with its own zod schema).
- [ ] Tests:
  - `public settings omit empty social links`
  - `public settings localize LT values`
  - `unknown setting key → 400`
  - `invalid whatsapp number → 400`
- [ ] Commit.

### Task P4-T2: Categories
- Public routes:
  - `GET /categories` (active, ordered, with cover image and min "from" price)
  - `GET /categories/:slug` (category + its active items, paginated; filters `?q`, `?minPrice`, `?maxPrice`, plus `?from&to&guests` for STOCK/UNIT, which return only items available for that range, using P5's availability; until P5 this filter returns all)
- Admin routes:
  - `GET|POST /admin/categories`, `GET|PATCH|DELETE /admin/categories/:id`
  - `bookingMode` is immutable once the category has items (`422 MODE_LOCKED`)
  - Delete is only allowed when the category is empty, otherwise `409 CATEGORY_NOT_EMPTY`
- [ ] Tests:
  - `inactive category hidden publicly but listed for admin`
  - `slug auto-generated from en name and unique`
  - `MODE_LOCKED`
  - `CATEGORY_NOT_EMPTY`
- [ ] Commit.

### Task P4-T3: Hotels
- Public routes:
  - `GET /hotels`
  - `GET /hotels/:slug` (hotel + active room-type items)
- Admin routes:
  - `GET|POST /admin/hotels`, `GET|PATCH|DELETE /admin/hotels/:id`
- A room item in a STOCK category **requires** `hotelId`. Items in other modes must not have one.
- [ ] Tests:
  - `room item without hotelId in STOCK category → 400`
  - `hotel lists only its rooms`
- [ ] Commit.

### Task P4-T4: Items + mode-specific children
**Files:** `items.*`, `routes.*` (vehicle routes), `timeSlots.*`, `priceRules.*`, `availabilityBlocks.*`, `validators/itemDetails.validators.js`.

- `itemDetails.validators.js` exports `detailsSchemaFor(bookingMode)`:
  - **UNIT:** `{ building LT?, apartmentNo?, rooms, beds, bathrooms, maxGuests, floor?, view?: 'sea'|'street'|'garden'|'other', amenities: string[], beachDistanceM? }`. `amenities` and `features` are keys (`kitchen`, `tv`, `air-conditioning`, …) that the frontend translates.
  - **STOCK:** `{ maxGuests, bedType LT, features: string[] }`
  - **ROUTE:** `{ seats, luggage }`
  - **ACTIVITY:** `{ durationMinutes?, minAge?, meetingPoint LT?, transportIncluded? }`
  - **INQUIRY:** `{ indicativePrice LT? , schedule LT? }`
- Public routes:
  - `GET /items/:slug`: the full detail page payload, including media, hotel, routes/slots and the deposit and policy (item override, else category default), with a `bookable: boolean` flag (false for INQUIRY or `whatsappOnly`) and a `whatsappMessage` (localized "Hello, I'd like to book …").
- Admin routes:
  - `GET|POST /admin/items` (filter `?categoryId`), `GET|PATCH /admin/items/:id`, `DELETE /admin/items/:id`
    - **Delete rule:** if the item has bookings, set `archivedAt` (`200 { archived: true }`); otherwise hard-delete.
  - `POST /admin/items/:id/duplicate`
  - `GET|POST /admin/items/:id/routes`, `PATCH|DELETE /admin/routes/:id`
  - `GET|POST /admin/items/:id/slots`, `PATCH|DELETE /admin/slots/:id` (a slot with bookings cannot be deleted: `409 SLOT_HAS_BOOKINGS`, deactivate it instead; the database enforces this with `onDelete: Restrict`)
  - `GET|POST /admin/items/:id/price-rules`, `PATCH|DELETE /admin/price-rules/:id` (rules on the same item must not overlap: `409 PRICE_RULE_OVERLAP`)
  - `GET|POST /admin/items/:id/blocks`, `PATCH|DELETE /admin/blocks/:id` (`quantity ≤ stockQuantity`)
- [ ] Tests:
  - `UNIT item forces stockQuantity 1`
  - `details validated per mode`
  - `INQUIRY item bookable=false with whatsappMessage`
  - `delete item with bookings archives it`
  - `archived item 404 publicly`
  - `PRICE_RULE_OVERLAP`
  - `route only allowed on ROUTE items`
  - `slot only on ACTIVITY items`
  - `delete slot with bookings → 409 SLOT_HAS_BOOKINGS`
- [ ] Commit.

### Task P4-T5: Media library + uploads
**Files:** `src/middlewares/upload.js` (multer to a temp dir), `src/services/media.service.js` (sharp), `src/models/media.model.js`, `media.controller.js`, `media.routes.js`, `tests/integration/media.test.js`.

- Admin routes:
  - `POST /admin/media`, multipart `file` or JSON `{ url }` for YouTube/Vimeo
    - Image: convert to WebP at 480/960/1600 (no upscaling), strip EXIF, store under `UPLOAD_DIR/yyyy/mm/<id>-<w>.webp`, record dimensions.
    - Video: MP4/WebM stored as is.
  - `GET /admin/media` (paginated, `?kind`)
  - `PATCH /admin/media/:id` (alt LT)
  - `DELETE /admin/media/:id`: `409 MEDIA_IN_USE` if it is linked anywhere
  - `PUT /admin/items/:id/media` (`{ items: [{ mediaId, isCover }] }`, sets order); the same for hotels
- [ ] Tests:
  - `image upload creates 3 webp variants`
  - `upload over limit returns 413 FILE_TOO_LARGE`
  - `exe renamed .jpg → 415 UNSUPPORTED_MEDIA` (magic-byte check)
  - `youtube url stored as EMBED`
  - `MEDIA_IN_USE`
- [ ] Switch the seed to the media pipeline. Commit, push `phase/4-catalog`, PR.

---

## P5 — Booking Engine & Payments

### Task P5-T1: Availability service
**Files:** `src/services/availability.service.js`, `src/models/booking.model.js` (`findHolding(itemId, start, end, now, tx)`), `tests/unit/availability.test.js`, `tests/integration/availability.test.js`.

**Produces:**
- `getNightlyAvailability(item, { from, to }, { now, tx }) -> [{ date, available }]`: for each night, `available = stockQuantity − Σ quantity(holding bookings covering night) − Σ quantity(blocks covering night)`. Nights outside `[availableFrom, availableTo)` count as 0.
- `getAvailableQuantity(item, range, opts) -> number`: the minimum over the nights.
- `getActivityRemaining(item, { date, timeSlotId }, opts) -> number | null`
- Public route `GET /items/:slug/availability?from&to`: returns the nightly array (calendar, `APT-04`), max 120 days.
- [ ] Tests:
  - `stock 5 with 3 booked leaves 2`
  - `unit with overlapping confirmed booking → 0`
  - `expired pending hold does not count`
  - `cancelled does not count`
  - `checkout day is free for next checkin`
  - `outside availableFrom/To → 0`
  - `block reduces stock`
  - `activity capacity counts adults+children per slot`
- [ ] Wire the P4-T2 `?from&to` filter to this. Commit.

### Task P5-T2: Pricing service + quote
**Files:** `src/services/pricing.service.js`, `src/validators/booking.validators.js`, `tests/unit/pricing.test.js`.

**Produces:**
- `nightlyPrice(item, date) -> Decimal`: the PriceRule covering `date`, else `basePrice`.
- `quote(item, input) -> { lines: [{ labelKey, unitPrice, quantity, nights?, amount }], total, deposit, currency: 'EGP' }`. Pure; `item` comes loaded with its rules, routes and slots.
  - **STOCK/UNIT:** Σ nightlyPrice × quantity. Must meet `minNights` (`422 MIN_NIGHTS`) and guests ≤ maxGuests × quantity (`422 TOO_MANY_GUESTS`).
  - **ACTIVITY:** `PER_PERSON` and `PER_TICKET` = adults×basePrice + children×(childPrice ?? basePrice) (adult and child tickets, `AQP-02`). `PER_RIDE` = quantity×basePrice.
  - **ROUTE:** the route price, or `roundTripPrice` when `roundTrip` (`422 NO_ROUND_TRIP` if null).
  - **Deposit:** `FIXED` = value (capped at the total); `PERCENT` = round(total × value/100, 2); `NONE` = 0. The item setting wins over the category.
- Public route `POST /bookings/quote` (same body as create, without customer fields) → the quote, plus `available` for the chosen range.
- [ ] Tests:
  - `Aug price rule applies only to Aug nights`
  - `3 nights × 2 rooms`
  - `safari 2 adults 1 child`
  - `aqua park adult and child tickets`
  - `round trip price`
  - `percent deposit rounding`
  - `fixed deposit capped at total`
  - `MIN_NIGHTS`
- [ ] Commit.

### Task P5-T3: Create booking (concurrency-safe) + hold expiry
**Files:** `src/services/booking.service.js`, `src/services/reference.js`, `src/controllers/public/bookings.controller.js`, `src/routes/public/bookings.routes.js`, `src/views/booking.view.js`, `src/jobs/expireHolds.js`, `tests/integration/bookings.create.test.js`.

**Produces:**
- `createBooking(input, { source: 'WEBSITE' | 'ADMIN', adminId? }) -> Booking`. It runs in one interactive transaction:
  1. `SELECT … FROM "Item" WHERE id = $1 FOR UPDATE` (serializes bookings per item).
  2. Load the item and its category. Reject archived, inactive, INQUIRY or `whatsappOnly` items (`422 BOOKING_NOT_ALLOWED`).
  3. Check availability (P5-T1). If short, `409 BOOKING_UNAVAILABLE` with `{ available }`.
  4. Quote (P5-T2).
  5. Insert with `status PENDING` (admin source may pass `CONFIRMED`), `holdExpiresAt = now + setting booking.holdHours`, `itemSnapshot`, `priceBreakdown`, totals, `paymentMethod CASH`, and `createdByAdminId = adminId` for admin bookings. `reference` is required at insert, so first take `seq = nextval(pg_get_serial_sequence('"Booking"', 'seq'))` in the same transaction, then insert both `seq` and `reference = PX-<year>-<seq padded 5>`.
- **Migration (this task):** add `Booking.createdByAdminId String?` and `Booking.statusChangedByAdminId String?`, both relations to `AdminUser` with `onDelete: SetNull`.
- Public route `POST /bookings`: rate-limited to 10 per hour per IP, with honeypot field `website` (must be empty, otherwise silently 201 with no record). Returns `{ reference, status, total, deposit, holdExpiresAt, whatsappUrl }`.
- `expireStaleHolds(now) -> count`: sets `EXPIRED` where PENDING and `holdExpiresAt ≤ now`. `server.js` runs it every 5 minutes.
- Customer validation: name 2–80 characters; phone in E.164 (`+` and 8–15 digits) with `phoneIsWhatsapp`; email optional and valid; nationality optional ISO-2; notes ≤ 1000; `acceptTerms` true.
- [ ] Tests:
  - `creates PENDING booking with reference PX-YYYY-00001`
  - `concurrent bookings for last unit: one 201, one 409` (fire 2 requests with `Promise.all`)
  - `booking total unchanged after price edit`
  - `yacht booking → 422 BOOKING_NOT_ALLOWED`
  - `honeypot filled → no row`
  - `expireStaleHolds expires only past holds`
  - `expired hold frees the apartment for a new booking`
- [ ] Commit.

### Task P5-T4: Payments module (cash now, Paymob/Fawry ready)
**Files:** `src/services/payments/{index.js,cash.provider.js,paymob.provider.js,fawry.provider.js}`, `src/routes/public/payments.routes.js`, `tests/unit/payments.test.js`.

**Produces:**
- Provider interface: `{ code, isConfigured(env) -> boolean, start(booking, opts) -> { type: 'none'|'redirect'|'reference', url?, reference? }, verifyWebhook(req) -> { bookingReference, status: 'PAID'|'FAILED', providerRef, raw } }`.
- `getEnabledProviders(settings, env)` = (setting `payments.enabled`) ∩ (`isConfigured`). Cash is always configured.
- `paymob` and `fawry`: `isConfigured` checks their env keys. `start` and `verifyWebhook` throw `HttpError(501,'PROVIDER_NOT_IMPLEMENTED')` until real integration. Comments mark where the HMAC check and API calls go, with links to the provider docs.
- `createBooking` accepts `paymentMethod`; a disabled method gives `422 PAYMENT_METHOD_DISABLED`.
- Public route `POST /payments/:provider/webhook`: records a `Payment` row and updates `Booking.paymentStatus`. Covered by a fake provider in tests.
- [ ] Tests:
  - `only CASH enabled by default`
  - `PAYMOB without keys not enabled even if in settings`
  - `PAYMENT_METHOD_DISABLED`
  - `webhook via fake provider marks booking PAID`
- [ ] Commit.

### Task P5-T5: Admin booking management + calendar
**Files:** `src/controllers/admin/bookings.controller.js`, `src/routes/admin/bookings.routes.js`, `src/services/booking.service.js` (add functions), `tests/integration/bookings.admin.test.js`.

**Produces:**
- `listBookings(filters) -> paginated`. Filters: `status`, `categoryId`, `itemId`, `from`, `to`, `q` (name, phone or reference). Sort newest first.
- `changeStatus(id, to, adminId)`: follows the **Status transitions** table, otherwise `422 INVALID_TRANSITION`. Sets `confirmedAt`/`cancelledAt`, records `statusChangedByAdminId`, and clears `holdExpiresAt` on confirm.
- `extendHold(id, hours)`
- `updateBooking(id, { internalNotes?, depositReceived?, paymentStatus? })`
- Manual booking = `createBooking(input, { source: 'ADMIN' })`, which can skip `acceptTerms` and set the initial status.
- Admin routes:
  - `GET /admin/bookings`, `GET /admin/bookings/:id`
  - `PATCH /admin/bookings/:id`
  - `POST /admin/bookings/:id/status` (`{ status }`)
  - `POST /admin/bookings/:id/extend-hold` (`{ hours }`)
  - `POST /admin/bookings` (manual)
  - `GET /admin/calendar?from&to&categoryId?`: per item, the nights with bookings/blocks and the availability counts (ADM-22)
- The booking view includes `whatsappUrl` for the customer (ADM-24).
- [ ] Tests:
  - `confirm pending`
  - `cannot confirm expired → INVALID_TRANSITION`
  - `cancel releases inventory`
  - `manual booking blocks dates`
  - `search by phone`
  - `calendar shows booked nights`
- [ ] Commit, push `phase/5-booking`, PR.

---

## P6 — Reviews, Dashboard Counters, Reports

### Task P6-T1: Reviews
- Public routes:
  - `GET /reviews` (approved only, paginated, newest first, `?featured`)
  - `GET /reviews/summary` (`{ average, count, distribution: {1..5} }`)
  - `POST /reviews` (`{ name, country, email?, rating 1–5, comment 10–2000 characters, itemId?, website(honeypot) }`): rate-limited to 3 per day per IP; the IP is stored only as a salted hash; status `PENDING`
- Admin routes:
  - `GET /admin/reviews?status`
  - `PATCH /admin/reviews/:id` (`{ status?, featured?, reply?, name?, comment? }`)
  - `DELETE /admin/reviews/:id`
- [ ] Tests:
  - `new review hidden until approved`
  - `approved review appears with flag country and without email`
  - `rejected never public`
  - `summary averages approved only`
  - `rating 6 → 400`
  - `4th review same IP same day → 429`
- [ ] Commit.

### Task P6-T2: Dashboard counters
There is no contact form: visitors use WhatsApp (decision D4).
- Admin route `GET /admin/dashboard/counters` → `{ pendingBookings, pendingReviews, todayStarts, upcoming7Days }` (ADM-51, RPT-03)
- [ ] Test: `counters reflect data`. Commit.

### Task P6-T3: Reports + CSV export
- Admin routes:
  - `GET /admin/reports/summary?from&to` → `{ bookingsByStatus, bookingsByCategory, revenueByCategory (CONFIRMED+COMPLETED), revenueByMonth, occupancy: [{ itemId, name, bookedNights, availableNights, rate }], topItems, nationalities, reviews: { average, pending } }` (RPT-01)
  - `GET /admin/reports/bookings.csv?from&to&status`: UTF-8 **with BOM** (so Excel shows Arabic correctly), one row per booking (RPT-02)
- [ ] Tests:
  - `revenue counts confirmed and completed only`
  - `occupancy rate for apartment`
  - `csv has BOM and header row`
- [ ] **API audit:** the OpenAPI coverage test passes. `docs/API.md` endpoint index is complete. Every endpoint has request/response examples.
- [ ] Commit, push `phase/6-reviews-reports`, PR. **The API is complete at this point.**

---

## P7 — Frontend Foundation & Design System

### Task P7-T1: Next.js app, locale routing, hidden admin path
**Files:** `frontend/*` (via `npx create-next-app@latest frontend` with JavaScript, App Router, ESLint, no src dir, alias `@/*`), `proxy.js`, `i18n/{config.js,dictionaries.js,ar.json,en.json}`, `app/[lang]/layout.js`, `next.config.mjs`.

- [ ] Port `i18n/config.js` from BrightSmile: `locales = ['en','ar']`, `defaultLocale = 'en'`, `dirOf`, `localePath`, `intlLocale` (`ar` uses Western digits for prices and phones, per I18N-09).
- [ ] `proxy.js`:
  1. A path without a locale redirects to cookie, then Accept-Language, then `en`.
  2. `/{lang}/{ADMIN_PATH}/…` is **rewritten** to `/{lang}/admin/…`.
  3. A direct `/{lang}/admin…` returns **404**.
  4. `/api/*` passes through.
- [ ] `next.config.mjs` rewrites `/api/:path*` and `/uploads/:path*` to `API_INTERNAL_URL`.
- [ ] **Visitor IP reaches the API.** Behind the Next.js rewrite and server-side fetches, the API sees the frontend's IP, so every visitor would share one rate-limit bucket (and 5 bad logins would lock the owner out). Check that the rewrite forwards `X-Forwarded-For` and set `TRUST_PROXY_HOPS` to match. For server-side `apiServer` calls, forward the visitor IP in a header that the API trusts only together with a shared secret (`INTERNAL_PROXY_SECRET`), as BrightSmile's `requestContext` does. Test: two visitors through the frontend get separate limits.
- [ ] `<html lang dir>` is set per locale. `generateStaticParams` covers both locales.
- [ ] **Verify** in the browser: `/` goes to `/en`; `/ar` is RTL; `/en/admin` is 404; `/en/<ADMIN_PATH>` shows the placeholder page.
- [ ] Commit.

### Task P7-T2: Design direction & tokens
**Skills:** invoke `impeccable` (design direction) and `web-motion-library` (motion choices) before styling.

- [ ] Produce a short design direction: Mediterranean summer × phoenix fire. Palette tokens come from REQUIREMENTS §4.2. Typography:
  - EN display: a slab/serif display face echoing the logo; EN body: a clean sans.
  - AR display: a bold friendly Arabic face; AR body: a readable Arabic sans.
  - Loaded with `next/font`, with full Arabic glyph coverage.
- [ ] `app/globals.css`: CSS custom properties for colours, spacing, radius, shadows, z-index and motion durations. Use **logical properties** (`margin-inline-start`, …) everywhere so RTL mirrors for free.
- [ ] A homepage hero comp (static HTML in `docs/design/`) for owner approval **before** building P8.
- [ ] Commit.

### Task P7-T3: Layout, shared UI, motion toolkit, API client
**Files:** `components/site/{Header,Footer,LanguageSwitch,WhatsAppFloat,SiteNav}.js`, `components/ui/*` (Button, Card, Price, Badge, Stars, Field, Select, DateRange, Modal, Toast, Skeleton, Gallery, MapView, LocalizedInput for the admin), `components/fx/*` (port `Magnetic`, `Marquee`, `GlassCard` from BrightSmile; add `Reveal`, `Parallax`, `CountUp`, `KenBurns`), `lib/motion/index.js` (port from BrightSmile: `useFrameWhileVisible`, `pinProgress`, smooth scroll, reduced motion), `lib/api/{server.js,client.js}`, `lib/format.js`.

**Produces:**
- `apiServer(path, { lang, revalidate })`: server-side fetch to `API_INTERNAL_URL` with `?lang`, ISR `revalidate` default 60 s.
- `apiClient(path, opts)`: browser fetch to same-origin `/api/v1`, with credentials. Errors become `ApiError { status, code, message, details }`.
- `formatPrice(amount, lang) -> 'EGP 1,250' / '1,250 ج.م'`. `formatDate(date, lang)`.
- `LanguageSwitch` keeps the current path and swaps the locale segment (I18N-02).
- `WhatsAppFloat`: `wa.me/<settings.whatsapp>?text=<encoded page-aware message>` (GLB-02).
- `MapView`: Leaflet + OSM tiles, loaded only on the client (`dynamic(..., { ssr: false })`).
- [ ] **Verify:** the layout renders in both languages, the header/footer mirror in RTL, reduced motion disables effects, and Lighthouse a11y ≥ 95 on an empty page.
- [ ] Frontend Dockerfile (multi-stage, `next build` with `output: 'standalone'`). Add the `frontend` service to compose.
- [ ] Commit, push `phase/7-frontend-foundation`, PR.

---

## P8 — Public Site

Every page:
- is server-rendered with `generateMetadata` (title, description, canonical, `hreflang` alternates, OG image);
- shows a loading skeleton and an error boundary;
- works at 360 px wide;
- uses only dictionary strings for its own labels and static copy; catalog content, reviews and settings come from the API.

### Task P8-T1: Home page (HOME-01..08)
`components/home/`:
- `HeroSlider`: static slides from `content/home-slides.js` (starting copy in `docs/content/home-slides.js`, images moved to `public/`); fullscreen; auto-advance 6 s; pauses on hover/focus; swipe on touch; Ken Burns zoom; text reveal per slide; dots and arrows mirrored in RTL; first image `priority`.
- `Overview` (scroll reveal)
- `ServicesGrid` (category cards with hover lift and tilt; each links to its listing)
- `Featured` (featured items rail)
- `WhyMatrouh` (pinned scroll story: 3 beats, background parallax)
- `Testimonials` (marquee of approved reviews + average stars → /reviews)
- `ContactStrip` (WhatsApp / call buttons with the `Magnetic` effect)
- [ ] **Verify:** an item featured in the dashboard appears in the rail after revalidate; LCP < 2.5 s on simulated 4G (Lighthouse mobile). Commit.

### Task P8-T2: Services, category listings, hotel pages
- `/[lang]/services`: all active categories.
- `/[lang]/services/[category]`: item cards (cover, name, key facts per mode, "from" price), filters (dates + guests for UNIT/STOCK; vehicle type for ROUTE), and an empty state.
- The `hotels` category lists **hotels**, then `/[lang]/services/hotels/[hotel]` lists that hotel's room types.
- [ ] Commit.

### Task P8-T3: Item detail page
- `/[lang]/services/[category]/[item]`: gallery (lightbox, video and YouTube embed), description, included/excluded, key facts from `details`, map (when lat/lng set), availability calendar (UNIT/STOCK, from P5-T1), price info, policy and deposit, then either the **booking panel** (sticky on desktop, bottom sheet on mobile) or the **"Book on WhatsApp"** button for INQUIRY/`whatsappOnly` items (YCH-02).
- JSON-LD: `Product`+`Offer`, or `LodgingBusiness` for hotels/apartments (NFR-12).
- [ ] Commit.

### Task P8-T4: Booking flow
`components/booking/`:
- `BookingPanel` adapts to the booking mode:
  - UNIT/STOCK: date range + rooms + guests
  - ACTIVITY: date + slot + adults/children or quantity
  - ROUTE: route + one-way/round + date + time + pickup + passengers
- It calls `POST /bookings/quote` live (debounced 300 ms) and shows the breakdown and deposit.
- Then `/[lang]/book/[item]`: customer details form (phone with country picker, defaulting from the browser), payment method (only the enabled ones; at launch "Cash on arrival"), terms checkbox with the policy text, submit.
- Then `/[lang]/booking/[reference]` confirmation: reference, summary, hold notice ("we will contact you within 24 h"), and a WhatsApp follow-up button with the reference pre-filled.
- Errors:
  - `409 BOOKING_UNAVAILABLE` → "Just booked by someone else, pick other dates", and the calendar refreshes.
  - `429` → a friendly retry message.
- [ ] **Verify** end to end against the seeded data in both languages: book an apartment, then the same dates are blocked on the calendar; book safari; book transport. Commit.

### Task P8-T5: Reviews, About, Contact, legal, SEO plumbing
- `/[lang]/reviews`: summary (average + distribution), list with country flags and paging, "Write a review" form (stars input, honeypot). After submit: "Thanks, your review will appear after approval."
- `/[lang]/about`, `/[lang]/terms`, `/[lang]/privacy`: static copy from the dictionaries (starting copy in `docs/content/pages.js`).
- `/[lang]/contact`: static copy, plus phone, WhatsApp button, map and socials from `GET /settings/public` (socials hidden when empty). No contact form (decision D4).
- `app/sitemap.js` (every page × locale, with alternates), `app/robots.js` (disallow the admin), JSON-LD `TravelAgency` + `AggregateRating` in the layout.
- [ ] Commit, push `phase/8-public-site`, PR.

---

## P9 — Admin Dashboard UI

All pages are under `app/[lang]/admin/`, reached only through `/{lang}/{ADMIN_PATH}`, `noindex`, Arabic by default (ADM-03), and usable on a phone (ADM-04). A `requireAdmin` layout calls `GET /admin/auth/me` server-side and redirects to login on 401.

### Task P9-T1: Login + shell + overview
- Login page (username + password, error states, 429 message). `lib/api/client.js` gets a 401 handler: call `POST /admin/auth/refresh` once (one refresh in flight per tab), then retry the original request once whatever refresh answered (another tab may have refreshed first), else go to login.
- Shell: sidebar (collapses to a bottom bar on mobile) with badges from `/admin/dashboard/counters`, a language toggle and logout.
- Overview: KPI cards (pending bookings, today's starts, next 7 days, pending reviews) and the latest 10 bookings.
- [ ] Commit.

### Task P9-T2: Bookings + calendar
- Bookings table: filters and search, status chips, row → detail drawer. The detail drawer shows the customer, a WhatsApp/call button, items, the price breakdown, a deposit-received toggle, internal notes, status actions limited to valid transitions, and extend hold.
- Manual booking form (reuses the BookingPanel logic).
- Calendar: month grid per item for apartments and rooms (booked, pending, blocked, free), plus a "block dates" action.
- [ ] Commit.

### Task P9-T3: Catalog editors
- Categories list and editor: booking mode chosen at create, locked afterwards; `LocalizedInput` tabs per supported language; policy and deposit.
- Hotels editor (map pin picker).
- Items editor with mode-aware sections:
  - details fields from `detailsSchemaFor(mode)`
  - pricing and price rules
  - stock/capacity
  - availability window
  - media picker with drag-to-reorder and choose-cover
  - routes table (ROUTE)
  - slots (ACTIVITY)
  - blocks
  - SEO
  - active / featured / WhatsApp-only toggles
  - duplicate
- Missing-translation warnings (I18N-06).
- Media library: grid, upload (progress, size limits stated), alt text, delete with in-use guard.
- [ ] Commit.

### Task P9-T4: Reviews, settings, admins, reports
- Reviews moderation queue (Pending tab first): approve, reject, feature, reply, edit.
- Settings: contact, socials, WhatsApp, map pin, hold hours, payment methods (Paymob/Fawry shown as "not configured" until env keys exist).
- Admin accounts (create, change password, delete).
- Reports: date range, KPI totals, bar charts (bookings and revenue by category and month), occupancy table, nationalities, CSV download. **Invoke the `dataviz` skill before building the charts.**
- [ ] Commit, push `phase/9-dashboard`, PR.

---

## P10 — Docker, QA & Release

### Task P10-T1: Full Docker run
- [ ] `docker compose up --build` from a clean clone with only `.env` copied from the example. It must bring up db → backend (migrate deploy + optional seed when `SEED_ON_START=true`) → frontend. Uploads go to a volume.
- [ ] README "Run with Docker" and "Run locally (db in Docker, apps with npm run dev)". Both paths tested.

### Task P10-T2: End-to-end smoke + quality passes
- [ ] Playwright smoke test `e2e/booking.spec.js`: visit `/ar`, open an apartment, quote, book, then log in to the admin via `ADMIN_PATH`, confirm the booking, and check the dates are blocked on the public calendar. Run it in both locales.
- [ ] Lighthouse mobile on Home, a listing and an item page: Performance ≥ 85, Accessibility ≥ 95, SEO ≥ 95, Best Practices ≥ 95. Fix the regressions.
- [ ] Security pass (`security-and-hardening` skill): headers, rate limits, auth, upload checks, `npm audit`. **Re-check the repo for secrets** (git log included).
- [ ] RTL visual pass on every page at 360 / 768 / 1280 px.

### Task P10-T3: CI + release
- [ ] `.github/workflows/ci.yml`: on push/PR, start a Postgres service, then backend `npm ci && npm run db:deploy && npm test`, then frontend `npm ci && npm run lint && npm run build`, then check that `schema.sql` is in sync (`db:snapshot` and `git diff --exit-code`).
- [ ] Final README (overview, screenshots, stack, run, env table, folder guide, links to the docs).
- [ ] Merge, then tag `v1.0.0`.

---

## Requirements Traceability (spec → task)

| Requirement group | Tasks |
|---|---|
| USR-01..03, ADM-01..05 | P3-T1, P3-T2, P7-T1, P9-T1 |
| I18N-01..09 | P2-T2, P7-T1, P7-T3, P8 (all), P9-T3 |
| BRD-01..04 | P1-T3 (assets), P7-T2, P8-T1 |
| GLB-01..04, HOME-01..08 | P7-T3, P8-T1 |
| SVCP-01..04 | P4-T2, P8-T2, P8-T3 |
| ABT-*, CNT-01..04 | P4-T1 (settings), P8-T5, P9-T4 (settings) |
| SVC-01..03 | P1-T2, P4-T2, P4-T4, P9-T3 |
| HTL-00..07 | P4-T3, P4-T4, P5-T1, P8-T2, P9-T3 |
| APT-01..07 | P4-T4, P5-T1, P5-T2, P8-T3 |
| TRN-01..06 | P1-T3, P4-T4, P5-T2, P8-T4 |
| YCH-01..05 | P4-T4, P8-T3 |
| SAF-*, WTR-*, AQP-* | P4-T4, P5-T1, P5-T2, P8-T4 |
| BKG-01..06 | P5-T1..T3, P5-T5 |
| PAY-01..06 | P5-T4, P9-T4 |
| REV-00..08 | P6-T1, P8-T5, P9-T4 |
| ADM-10..43, 50..52 | P4, P5-T5, P6, P9 |
| RPT-01..03 | P6-T3, P9-T4 |
| NFR-01..51 | P4-T5, P8 (SEO), P10-T2 |

**Deliberately not in v1** (REQUIREMENTS §14/§15): customer accounts, notifications, currency conversion, review photos (REV-04 optional photos are deferred), audit log (ADM-60), live Paymob/Fawry calls (the stubs are ready).
