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

The backend and frontend services are added in later phases. This README is updated as they land.

## Documentation

- [Requirements](docs/REQUIREMENTS.md): what the site must do
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md): phases, data model and decisions
