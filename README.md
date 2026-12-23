# CV Editor

Write a CV, pick a template, get AI help with the wording, download a PDF.

Architecture, stack choices and roadmap: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Requirements

- Node 24.12 or later (`.nvmrc`), pnpm via Corepack (`corepack enable`)
- A Supabase project (auth and database). Docker is only needed to run the API tests locally.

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

Moving CVs from the old local database (Better Auth users): sign up in the new app with the same
email, then run `SOURCE_DATABASE_URL=postgres://cv:cv@localhost:5432/cv pnpm db:import-local`.
It only reads the old database and can be run again safely.

AI suggestions need Claude API credentials in the API's environment:
`ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart`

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
| `pnpm db:import-local`      | Copy CVs from the old local database into `DATABASE_URL`         |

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
