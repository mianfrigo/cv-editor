# CV Editor

Write a CV, pick a template, get AI help with the wording, download a PDF.

Architecture, stack choices and roadmap: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Requirements

- Node 24.12 or later (`.nvmrc`), pnpm via Corepack (`corepack enable`)
- Docker, for the local Postgres

## Run it locally

```sh
corepack enable
pnpm install
cp .env.example .env             # then set BETTER_AUTH_SECRET
docker compose up -d             # Postgres 17 on :5432
pnpm db:migrate
pnpm db:seed                     # optional: demo login + sample CV (see .env)
pnpm --filter @cv/api exec playwright install chromium   # only for PDF export
pnpm dev                         # web on http://localhost:5173, API on :3000
```

AI suggestions need Claude API credentials in the API's environment:
`ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart`

## Common tasks

| Command                     | What it does                                                          |
| --------------------------- | --------------------------------------------------------------------- |
| `pnpm dev`                  | Web and API in watch mode                                             |
| `pnpm lint` / `pnpm format` | Biome check / fix                                                     |
| `pnpm typecheck`            | `tsc` in every package                                                |
| `pnpm test`                 | Vitest; API tests run when `DATABASE_URL` is set                      |
| `pnpm build`                | Builds the web app to `apps/web/dist`                                 |
| `pnpm db:generate`          | New SQL migration from `packages/db/src/schema.ts`                    |
| `pnpm db:migrate`           | Apply migrations                                                      |
| `pnpm db:seed`              | Demo login (`SEED_EMAIL` / `SEED_PASSWORD` in `.env`) and a sample CV |

## Production

One Node process serves both the API and the built web app:

```sh
pnpm build
WEB_DIST=../web/dist NODE_ENV=production pnpm --filter @cv/api start
```

Set `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (the public URL) and
`ANTHROPIC_API_KEY` in the host's secret store. PDF export needs Chromium on the host.
