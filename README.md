# CV Editor

Write a CV, pick a template, get AI help with the wording, download a PDF.

Architecture, stack choices and roadmap: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Requirements

- Node 24.12 or later (`.nvmrc`), pnpm via Corepack (`corepack enable`)
- A Supabase project (auth, and the database unless you use a local one). Docker is only needed for a local database and the API tests.

## Run it locally

```sh
corepack enable
pnpm install
cp .env.example .env             # then fill in the Supabase values (see below)
pnpm db:migrate                  # creates the tables in your Supabase database
pnpm --filter @cv/api exec playwright install chromium   # only for PDF export
pnpm dev                         # web on http://localhost:5173, API on :3000
```

Supabase setup (once):

1. Create a project. Copy the project URL and the publishable key (Project settings > API) and the
   Postgres connection string (Connect) into `.env`.
2. Authentication > Sign In / Providers > Email: leave "Confirm email" on, or turn it off while
   developing. Under Authentication > URL Configuration, set the site URL to `http://localhost:5173`.
3. Under Project settings > JWT Keys, use the default asymmetric signing keys. The API verifies
   tokens against the project's published keys; legacy shared-secret (HS256) projects are not supported.
4. Sign up in the app. `pnpm db:seed` then adds a sample CV to that account (`SEED_EMAIL` in `.env`).

The tables have row level security on and no policies, and the API connects as the database
owner, so Supabase's own data API cannot read them. Do not add policies without a reason.

AI suggestions need Claude API credentials in the API's environment:
`ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart`

## Local database

Auth always stays on your Supabase project; only the database can be local. In `.env` keep the
`SUPABASE_URL` and `VITE_SUPABASE_*` values and swap `DATABASE_URL`:

```sh
docker compose up -d
docker compose exec postgres createdb -U cv cv_dev        # a fresh database, once
# .env: DATABASE_URL=postgres://cv:cv@localhost:5432/cv_dev
pnpm db:local-shim && pnpm db:migrate
```

`cvs.user_id` references `auth.users`, which a plain Postgres only has as an empty stand-in, so your
Supabase account must be copied into it once. Put its email in `SEED_EMAIL` and its UID (Supabase >
Authentication > Users) in `SEED_USER_ID`, then run `pnpm db:seed`. That also adds a sample CV.
Anyone else who signs in needs the same one-off copy, or their first request fails on the foreign key.

## Common tasks

| Command                     | What it does                                                     |
| --------------------------- | ---------------------------------------------------------------- |
| `pnpm dev`                  | Web and API in watch mode                                        |
| `pnpm lint` / `pnpm format` | Biome check / fix                                                |
| `pnpm typecheck`            | `tsc` in every package                                           |
| `pnpm test`                 | Vitest; the API's database tests need a local Postgres (below)   |
| `pnpm build`                | Builds the web app to `apps/web/dist`                            |
| `pnpm db:generate`          | New SQL migration from `packages/db/src/schema.ts`               |
| `pnpm db:migrate`           | Apply migrations                                                 |
| `pnpm db:seed`              | Sample CV for the account in `SEED_EMAIL`                        |
| `pnpm db:local-shim`        | Supabase stand-ins (`auth.users`, roles) on a **local** Postgres |

API database tests run against a throwaway local Postgres, never Supabase:

```sh
docker compose up -d
DATABASE_URL=postgres://cv:cv@localhost:5432/cv_test pnpm db:local-shim && pnpm db:migrate   # create the cv_test database first
DATABASE_URL=postgres://cv:cv@localhost:5432/cv_test pnpm test
```

## Production

One Node process serves both the API and the built web app:

```sh
pnpm build
WEB_DIST=../web/dist NODE_ENV=production pnpm --filter @cv/api start
```

Set `SUPABASE_URL`, `DATABASE_URL` and `ANTHROPIC_API_KEY` in the host's secret store, and
`VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` in the build environment (they are compiled
into the web app). Add the production URL to Authentication > URL Configuration. PDF export needs Chromium on the host.
