# Phoenix Travel

Website for **Phoenix Travel (فونكس ترافل)**, a tourism company in Marsa Matrouh, Egypt. It is a bilingual (Arabic / English) marketing site with online booking for hotels, apartments, transportation, safari, water games and the aqua park, enquiry-only yacht trips, moderated guest reviews and a private admin dashboard.

## Repository layout

| Folder | What it holds |
|---|---|
| `frontend/` | Next.js site: public pages at `/ar` and `/en`, plus the dashboard |
| `backend/` | Node.js + Express REST API (MVC: routes → controllers → services → models) using Prisma |
| `database/` | Prisma schema, every migration, and a full SQL snapshot (`schema.sql`) to rebuild the database |
| `docs/` | Requirements, implementation plan and API guide |

## Requirements

- Docker Desktop (Compose v2)
- Node.js 22 LTS (only needed to run the apps outside Docker)

## Getting started

1. Copy the environment file and change every `change-me` value:

   ```bash
   cp .env.example .env
   ```

2. Start PostgreSQL:

   ```bash
   docker compose up -d db
   ```

   This creates two databases: `phoenix` (the app) and `phoenix_test` (integration tests). The database listens on host port `5433` by default (`POSTGRES_PORT`).

3. Check that it is running:

   ```bash
   docker compose exec db psql -U phoenix -c "\l"
   ```

4. Create the tables and load the starting content (from `backend/`):

   ```bash
   cd backend
   npm install
   npm run db:deploy
   npm run db:seed
   ```

5. Create an admin account (you are asked for the password):

   ```bash
   npm run admin:create -- <username>
   ```

See [database/README.md](database/README.md) for migrations, snapshots, restores and backups.

## Running the API

**Locally** (database in Docker, API with Node), from `backend/`:

```bash
npm run dev      # restarts on file changes; http://localhost:4000
npm test         # unit + integration tests (uses the phoenix_test database)
```

**In Docker** (database and API together):

```bash
docker compose up -d --build backend
```

The container applies pending migrations at start. Either way, check it with `http://localhost:4000/api/v1/health` and browse the API reference at `http://localhost:4000/api/docs`.

### Backend structure

```
backend/src/
├── server.js       starts HTTP, timeouts, graceful shutdown
├── app.js          builds the Express app: security, parsing, routes, errors
├── config/         env.js (validated environment), constants.js
├── db/             prisma.js (shared connection pool), seed/
├── routes/         URL + method → controller (public/, admin/, index.js)
├── controllers/    read the request, call one service, render a view
├── services/       business rules; throw HttpError
├── models/         the only files that query the database
├── views/          shape the JSON response (localize, hide private fields)
├── validators/     zod schemas for request input (from P3)
├── middlewares/    request id, rate limit, language, validation, errors
└── utils/          dates, money, translated text, slugs, errors, logger
```

## Running the site

With the API running, from `frontend/`:

```bash
npm ci
npm run dev      # http://localhost:3000, opens /en or /ar
npm run lint
npm run build    # works without the API; then `npm start`
```

The browser only talks to the site, which passes `/api` and `/uploads` on to `API_INTERNAL_URL` (default `http://localhost:4000`). Set `FRONTEND_ORIGIN` to the public address, because the sitemap and the link previews use it. The site counts as a proxy, so the API needs `TRUST_PROXY_HOPS=1` (one more for each server in front of the site); otherwise all visitors share one rate limit.

### The dashboard

The dashboard is at `/ar/<ADMIN_PATH>` and `/en/<ADMIN_PATH>`; `/<ADMIN_PATH>` opens the language used last. `ADMIN_PATH` is in `.env`: choose a value nobody can guess, and restart the site after changing it. `/ar/admin` and `/en/admin` answer 404. Sign in with an account made by `npm run admin:create`; more accounts can be added inside the dashboard.

Its words are in `frontend/i18n/admin/`, one file for each language with the same keys.

Changes made in the dashboard appear on the public pages within five minutes.

The frontend's Docker service is added in a later phase.

## Documentation

- [Requirements](docs/REQUIREMENTS.md): what the site must do
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md): phases, data model and decisions
- [API guide](docs/API.md): languages, auth, errors, pagination, limits
