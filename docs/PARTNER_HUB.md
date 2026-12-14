# HNB Partner Hub — build notes

The Partner Hub is now part of kokenstick.com, at `/partner`. It is a B2B technical evaluation and
partner onboarding area, not a shop and not consumer marketing.

## Run it locally

```bash
cd koken-live
npm install
cp docs/env.partner-hub.example .env      # then edit AUTH_SECRET
npx prisma generate
npm run db:push        # creates prisma/dev.db (SQLite)
npm run db:seed        # synthetic demo data, clearly labelled DEMO
npm run dev            # http://localhost:3000/partner
npm test               # 27 tests, including a database-backed isolation test
```

Set `SEED_PASSWORD` before `npm run db:seed` to choose the demo password. If you do not, the seed
makes a random password and prints it once. No password is stored in the repository.

Seed logins (the password is the `SEED_PASSWORD` value):

| Email | Role | Use it to see |
|---|---|---|
| admin@koken.local | Super admin | Everything, including approvals |
| engineer@koken.local | Engineering manager | Capabilities and compatibility approval |
| buyer@demo.local | Verified partner | The full partner portal |
| applicant@demo.local | Partner, company PENDING | The verification wall |

**All seeded records are synthetic and labelled DEMO.** Delete them before any real use:
`npx prisma db push --force-reset` then create the first admin (see `docs/ADMIN_GUIDE.md`).

## Test the real sign-up and sign-in flow

`scripts/e2e-partner-flows.mjs` uses the running app and the forms in the browser. It reads the
server-action id from each page, posts the fields, and keeps the cookies the server sets. No
session is made by hand. It checks 25 steps: registration, the verification wall, a wrong password,
a correct password, staff approval of the company, organization isolation of a project and a
granted document, and sign out.

```bash
npm run build
SEED_PASSWORD=your-demo-password npx next start -p 3123 &
SEED_PASSWORD=your-demo-password npm run test:e2e
```

`tests/tenant-isolation.test.ts` is the database test: two companies, one project each, one
partner-only document granted to the first company. It calls the same queries the pages use, so a
query that loses its organization scope fails the test. It needs `npm run db:push` first.

## Demo logins cannot reach production

Three separate rules stop the seed accounts on a live site:

1. `prisma/seed.ts` refuses to run when `NODE_ENV=production` or when `DATABASE_URL` is not a local
   `file:` database.
2. `src/lib/demo-accounts.ts` refuses a login for an address at `koken.local` or `demo.local` when
   `NODE_ENV=production`, and drops such a session. `ALLOW_DEMO_LOGINS=true` is the only switch,
   and only for a local test of a production build.
3. `npm run check:production` reports a weak `AUTH_SECRET`, demo accounts still in the database,
   and DEMO organization records. Run it on the server before launch and after any import.

## What is built and working

| Module | Route | State |
|---|---|---|
| Capability explorer (approved records only) | `/partner/portal/capabilities` | Working |
| Compatibility checker, 4 outcomes, evidence refs | `/partner/portal/compatibility` | Working, unit-tested |
| OEM project wizard, drafts, reference numbers, stages | `/partner/portal/projects` | Working |
| Capacity planner, deterministic, labelled preliminary | `/partner/portal/capacity` | Working, unit-tested |
| Document portal with access levels, expiry, download tracking | `/partner/portal/documents` | Working |
| Technical assistant with citations and escalation | `/partner/portal/assistant` | Working (local retrieval) |
| Partner dashboard, inquiries, meeting requests, settings | `/partner/portal` | Working |
| Business registration and verification | `/partner/register`, `/partner/verification` | Working |
| Staff verification queue, analytics, audit log | `/partner/admin` | Working |
| Project and inquiry handling | `/partner/admin/work` | Working |
| Capability, compatibility, document and knowledge approval | `/partner/admin/content` | Working |

## What is not finished or not tested

- **Azure OpenAI.** The adapter is written (`src/lib/ai.ts`) and falls back to local retrieval. It has
  not been called against a real Azure deployment. Set `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_KEY`,
  `AZURE_OPENAI_DEPLOYMENT` to switch it on, then test one question.
- **pgvector semantic search.** Local retrieval is keyword scoring over approved text. Real vector
  search needs the Postgres switch described in `docs/ARCHITECTURE.md`.
- **Dynamics 365.** The webhook adapter is written and untested against a real tenant. Without
  `DYNAMICS_WEBHOOK_URL` the lead stays in the platform and the sync is written to the audit log.
- **MFA.** Fields exist (`mfaEnabled`, `mfaSecret`) but no TOTP flow is implemented.
- **Outlook and Teams calendar sync.** Meeting requests are stored; confirmation is manual.
- **Malware scanning.** File type and size are checked; no antivirus scan is connected.
- **Azure Blob Storage.** Local disk storage is used; the Blob driver is documented, not implemented.
- **Email notifications.** In-app notifications only.

## Security controls in place

- Signed HTTP-only session cookie (HMAC-SHA256), 8-hour expiry, constant-time signature check.
- bcrypt password hashing (cost 12), identical error for unknown email and wrong password.
- Login rate limit (8 per 10 minutes per email) and account lock after 10 failed logins.
- Server-side permission checks on every staff action (`src/lib/rbac.ts`).
- Tenant scoping in the query itself: the organization id comes from the session, never the request.
- Access-checked document downloads, outside the public folder, with download records.
- Zod validation on the server for every mutation.
- Audit log for approvals, downloads, denials and status changes.
- Security headers from `next.config.mjs` (CSP, frame denial, referrer policy and others).
- The AI prompt marks documents as data, never as instructions, and answers only from approved text.

## Test coverage

`npm test` runs 20 tests: compatibility decisions (9), capacity arithmetic (5), role permissions (6).
The tenant-isolation check is by query design plus the live check below. Add a database-backed test
before the first production release that logs in as two organizations and confirms a cross-tenant
read returns nothing.

## Verified on 14 December 2026

- `npx tsc --noEmit` exit 0.
- `npm test` 20 passed.
- `npm run build` exit 0.
- Built site on port 3117: all partner pages 200 with a session, 307 without; staff pages 200 for
  staff and 307 for a partner; compatibility returned COMPATIBLE with evidence and
  INSUFFICIENT_EVIDENCE for an unknown device; capacity returned 17 production days for 500,000
  sticks on the demo configuration; the assistant answered with a citation and said
  "This information requires confirmation from our team." for an uncovered question; document
  download returned the file; an unauthenticated API call returned 401.
