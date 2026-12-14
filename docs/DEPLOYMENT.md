# Deployment

The hub runs inside the existing kokenstick.com Next.js app. GoDaddy deploys `main`, so a push is a
deploy. The hub needs three things the marketing pages did not: a database, a secret and a writable
storage folder.

## 1. Required environment variables

| Name | Required | Meaning |
|---|---|---|
| `DATABASE_URL` | Yes | `file:/path/to/prod.db` for SQLite, or a PostgreSQL URL |
| `AUTH_SECRET` | Yes | 32+ random characters. The app refuses to start in production without it |
| `STORAGE_DIR` | Yes | Writable folder outside the web root, for document files |
| `SEED_PASSWORD` | No | Password for the seed script only. The seed refuses to run in production |
| `ALLOW_DEMO_LOGINS` | No | Leave unset in production. `true` turns the demo logins back on, for a local test only |
| `SMTP_*` | No | Used by the existing quote form, not the hub |
| `AZURE_OPENAI_ENDPOINT` / `_KEY` / `_DEPLOYMENT` | No | Switches the assistant to Azure OpenAI |
| `DYNAMICS_WEBHOOK_URL` | No | Forwards leads to Dynamics 365 |

Copy `docs/env.partner-hub.example` to `.env` and fill the values. Never commit `.env`. If a secret
ever reached a commit or a chat message, make a new one and replace it; do not reuse it.

## 2. First deploy

```bash
npm ci
npx prisma generate
npx prisma migrate deploy        # production: use migrations, not db push
npm run build
npm start
```

If the database starts empty, create the first admin. Do not run the seed here: it writes demo
logins and it refuses to run in production.

```bash
npx tsx scripts/create-admin.ts you@koken-inc.cn "Your Name"
```

(The script prints a one-time password. Change it at first sign-in.)

Then run the preflight on the server. It must print "Production preflight passed.":

```bash
NODE_ENV=production npm run check:production
```

## 3. Production database

SQLite is fine for a single-instance trial. Before real partner data:

1. Change `provider` to `postgresql` in `prisma/schema.prisma`.
2. Set `DATABASE_URL` to the Postgres URL.
3. `npx prisma migrate dev --name plant_to_postgres` locally, commit the migration,
   then `npx prisma migrate deploy` on the host.
4. Take a backup before and after the switch.

Postgres also makes the AI vector path possible (see `docs/ARCHITECTURE.md` §7).

## 4. Storage

`STORAGE_DIR` must be writable by the Node process and must not sit under `public/`. Files are served
only through `/api/partner/documents/:id/download`, which checks access and records the download.

## 5. Docker

```bash
AUTH_SECRET=$(openssl rand -hex 32) docker compose up --build
```

The compose file has no default secret. Without `AUTH_SECRET` the container stops, on purpose.

`docker-compose.yml` mounts a volume for the database and the uploads folder, so both survive a
recreate.

## 6. CI

`.github/workflows/ci.yml` runs on every push and pull request: install, generate, typecheck, tests,
build. It uses a throwaway SQLite file and a test secret. Add the workflow secrets before enabling a
deploy step.

## 7. Smoke test after each deploy

1. `/partner` loads and shows the sign-in links.
2. Sign in as a staff user; `/partner/admin` shows live counts.
3. Sign in as a partner; `/partner/portal` loads; `/partner/admin` redirects.
4. Run a compatibility check on a known device; the result names its evidence.
5. Download one document; the file opens and a download record exists.
6. Ask the assistant a question that no document covers; it must refuse.

## 8. Backups

- Database: daily file copy (SQLite) or `pg_dump` (Postgres).
- `STORAGE_DIR`: daily copy.
- Restore drill once a quarter: restore both into a staging folder, start the app, open a document.
