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
2. Authentication > Sign In / Providers: turn **off** "Allow new users to sign up". People get an
   account by invitation only. Under Authentication > URL Configuration, set the site URL to
   `http://localhost:5173` and add the same address to Redirect URLs.
3. Under Project settings > JWT Keys, use the default asymmetric signing keys. The API verifies
   tokens against the project's published keys; legacy shared-secret (HS256) projects are not supported.
4. Create your own account under Authentication > Users > **Add user**, with "Auto Confirm User"
   ticked. `pnpm db:seed` then adds a sample CV to it (`SEED_EMAIL` in `.env`).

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
Authentication > Users) in `SEED_USER_ID`, then run `pnpm db:seed`. That also adds a sample CV and makes
that account the admin. To fix a mistyped `SEED_EMAIL`, correct it and seed again.
Anyone else who signs in needs the same one-off copy, or the API answers them 401. Run `pnpm db:local-shim`
again after pulling changes to it.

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
| `pnpm admin:set <email>`    | Makes that account the admin (only one)                          |

API database tests run against a throwaway local Postgres, never Supabase:

```sh
docker compose up -d
export DATABASE_URL=postgres://cv:cv@localhost:5432/cv_test   # create the cv_test database first
pnpm db:local-shim && pnpm db:migrate && pnpm test
```

## Accounts and the admin

There are two roles, `user` and `admin`, with one admin at most. The admin gets a **Users** page
(account menu) to invite people, resend invitations, suspend, restore and delete accounts and send
password reset emails. Once:

1. Set `SUPABASE_SERVICE_ROLE_KEY` (Project settings > API keys; **secret**, server only) and
   `APP_URL` (where the app is served, e.g. `http://localhost:5173`) in the API's environment.
2. In Supabase, add `<APP_URL>/reset-password` under Authentication > URL Configuration > Redirect
   URLs, and configure **custom SMTP**: the built-in email service only delivers to members of your
   project's team, 2 messages an hour.
3. `pnpm db:migrate`, create your account with **Add user** as above and run
   `pnpm admin:set <your email>`.
   On a local database set up earlier, run `pnpm db:local-shim` once more first.
4. In Supabase, turn on **require current password when updating** in the Authentication password
   settings (accepting an invitation and the reset email are not affected). Also set a spend limit on the Anthropic workspace.

### Invitations

The admin invites an address. Supabase emails a link that works once; the person accepts it, chooses
a password and fills in their name, headline and contact info. Once, in Supabase:

1. Authentication > URL Configuration: add `<APP_URL>/accept-invite` to Redirect URLs. Without it the
   link in the email goes to the wrong page.
2. Authentication > Email Templates > Invite user: paste [`docs/email/invite.html`](docs/email/invite.html),
   with the subject "You're invited to CV Editor".
3. Set Email OTP expiration to 86400 seconds (24 hours). It applies to password reset links too.
4. Check that "Allow new users to sign up" is off.
5. Check that the email limit under Authentication > Rate Limits is enough. Mail to other people needs
   custom SMTP, and with Resend a verified domain.
6. Send one invitation to an address that is not your own.

Invitations need the Supabase database. With a [local database](#local-database) the invited account
is not in the stand-in: the email goes out, then the request fails.

Suspending bans the account in Supabase and marks it in the database, which the API checks on every
request, so a token already issued stops working at once.

## Production

One Node process serves both the API and the built web app:

```sh
pnpm build
WEB_DIST=../web/dist NODE_ENV=production pnpm --filter @cv/api start
```

Set `SUPABASE_URL`, `DATABASE_URL`, `ANTHROPIC_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and `APP_URL` in the host's secret store, and
`VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` in the build environment (they are compiled
into the web app). Add the production URL to Authentication > URL Configuration. PDF export needs Chromium on the host.

### Render (free plan)

[`Dockerfile`](Dockerfile) builds the one container and [`render.yaml`](render.yaml) describes the
service. Before the first deploy, set `region` in `render.yaml` to the one closest to your Supabase
project.

1. Nothing to run by hand: the container applies pending migrations every time it starts, before the
   server does. If one fails, the deploy fails and the previous one keeps serving, so a migration must
   also work with the code of the deploy before it (add columns first, remove them a release later).
2. In Render, choose **New > Blueprint** and connect the repository.
3. Enter the values it asks for. `APP_URL` is the service's `https://<name>.onrender.com` address,
   and `VITE_SUPABASE_URL` is the same as `SUPABASE_URL`. For `DATABASE_URL` use Supabase's
   **Session pooler** string, ending in `?sslmode=verify-full&sslrootcert=/etc/secrets/prod-ca-2021.crt`.
4. On the service, add a **Secret File** named `prod-ca-2021.crt` (Supabase: Database settings > SSL),
   then deploy again.
5. In Supabase, under Authentication > URL Configuration, set the Site URL to `APP_URL` and add
   `<APP_URL>`, `<APP_URL>/reset-password` and `<APP_URL>/accept-invite` to the redirect URLs. If you also develop against this
   project, keep `http://localhost:5173` and `http://localhost:5173/reset-password` in that list.

Later, Render deploys `main` once CI passes. Free plan limits: the service sleeps after 15 idle
minutes and takes about a minute to wake, its memory-held rate limits reset when it does, and Render
says not to use it for production.

**If PDF export fails with `Chromium sandboxing failed`**, the host does not allow the sandbox.
Setting `PDF_SANDBOX=off` on the service makes export work, but removes a layer of protection around
a browser that renders what users typed. Decide that knowingly.

To try the container locally:

```sh
docker build -t cv-editor --build-arg VITE_SUPABASE_URL=... --build-arg VITE_SUPABASE_PUBLISHABLE_KEY=... .
docker run --rm -p 3998:3000 -e SUPABASE_URL=... -e DATABASE_URL=... cv-editor
```
