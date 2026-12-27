# CV Editor: architecture

A web app for writing a CV, choosing a template, getting AI help with the text, and
downloading a PDF. One person edits one CV at a time; there is no real-time
collaboration.

## 1. Tech stack

| Layer         | Choice                                                   | Why                                                                                                                                                                                              |
| ------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Language      | TypeScript everywhere, Node 24                           | One language for the browser, the API and the shared packages. Node 24 runs `.ts` files directly (type stripping), so the API and the shared packages need no build step.                        |
| Monorepo      | pnpm workspaces + Turborepo                              | pnpm links the workspace packages; Turborepo runs `lint`, `typecheck`, `test`, `build` in dependency order and caches the results.                                                               |
| Frontend      | React 19, Vite, React Router, TanStack Query             | Vite for a fast dev server and build. TanStack Query holds server state (CV list, saves); the CV being edited is plain React state. No global store is needed.                                   |
| Rich text     | TipTap (ProseMirror)                                     | Gives clean, predictable HTML for descriptions; HTML in equals HTML out, so a save does not change the text by re-encoding it.                                                                   |
| CV rendering  | `@cv/render`: plain functions that return an HTML string | The same code feeds the editor (the CV in a shadow root, edited on the page), the thumbnails and PDF preview (a sandboxed `<iframe srcdoc>`) and the server PDF. What you see is what you print. |
| Backend       | Hono on Node (`@hono/node-server`)                       | Small, standards-based (`Request`/`Response`), built-in streaming helpers.                                                                                                                       |
| Validation    | zod (`@cv/schema`)                                       | One schema shared by the browser and the API; the API validates every write.                                                                                                                     |
| Database      | Supabase Postgres + Drizzle ORM / drizzle-kit            | A CV is one JSON document, stored as `jsonb`; relational tables for CVs and versions. Drizzle gives typed queries and SQL migrations checked into git.                                           |
| Auth          | Supabase Auth (email + password to start)                | The browser signs in with `supabase-js` and sends the access token as a Bearer header. The API verifies it against the project's JWKS (`jose`). Social logins are a dashboard setting.           |
| AI            | Anthropic SDK, `claude-opus-5-6`, streaming              | One endpoint, one model; text streams to the browser as it is written.                                                                                                                           |
| PDF           | Playwright (Chromium) `page.pdf()`                       | Prints the same HTML and CSS the page shows.                                                                                                                                                     |
| Lint / format | Biome                                                    | One fast tool for both.                                                                                                                                                                          |
| Tests         | Vitest                                                   | Unit tests per package; API tests against a real Postgres in CI.                                                                                                                                 |
| CI            | GitHub Actions                                           | Lint, typecheck, test (with a Postgres service), build on every push and pull request.                                                                                                           |
| Local infra   | Docker Compose (Postgres only)                           | A throwaway Postgres for the API tests, with stand-ins for Supabase's `auth` schema (`pnpm db:local-shim`).                                                                                      |

## 2. Repository layout

```
cv-editor/
├─ apps/
│  ├─ web/            React app (Vite). Dashboard, editor (editing on the page), AI popover.
│  └─ api/            Hono server. Auth, CV CRUD, versions, AI stream, PDF.
├─ packages/
│  ├─ schema/         @cv/schema: zod model of a CV, defaults, JSON merge patch.
│  ├─ render/         @cv/render: templates and renderCv(cv) -> HTML string.
│  └─ db/             @cv/db: Drizzle schema, client, migrations.
├─ docs/              This document.
├─ .github/workflows/ ci.yml
├─ docker-compose.yml Postgres for local development.
├─ turbo.json, pnpm-workspace.yaml, biome.json, tsconfig.base.json
└─ .env.example
```

Workspace packages export their TypeScript source directly (no `dist/`). Vite, Vitest
and Node 24 all read it as is. Only `apps/web` has a build step.

### Web app layout

`apps/web/src` follows the
[feature-based layout](https://dev.to/pramod_boda/recommended-folder-structure-for-react-2025-48mc):

```
src/
├─ assets/       Images.
├─ components/   Shared UI: common/ and layout/, one folder per component.
├─ config/       Environment variables.
├─ features/     Code owned by one feature: editor/, settings/ (components/, utils/, types.ts).
├─ hooks/        Shared hooks.
├─ pages/        One folder per screen.
├─ routes/       The router and the sign-in guard.
├─ services/     The API client and Supabase.
├─ styles/       MUI theme and shared styles.
├─ types/        Shared types.
├─ utils/        Shared helpers.
└─ App.tsx, main.tsx
```

Code used by one feature stays in its folder; move it out when a second one needs it. Tests sit next
to the code. Imports are relative and name the file (no index files or path aliases).

### API layout

One Hono app per resource, mounted in `app.ts` with `app.route()`. Tests sit beside the code they cover.

```
apps/api/src/
├─ index.ts        Starts the server.
├─ app.ts          Global middleware, route mounting, static web build.
├─ routes/         admin, ai, cvs, me: one Hono app each.
├─ middleware/     auth (requireUser, requireAdmin), ratelimit.
├─ services/       accounts (Supabase admin), pdf, cvFile, sanitize.
├─ scripts/        seed, set-admin: run from the command line.
└─ test/           Shared test helpers.
```

## 3. Components

```
 Browser (apps/web)
 ┌──────────────────────────────────────────────────────────────┐
 │ CV page (shadow root) ◄──► CV state ──► renderParts()        │
 │      │              │                                        │
 │      │      debounced JSON merge patch (1 s)                 │
 │      ▼              ▼                                        │
 │ AI popover      TanStack Query        supabase-js (sign in)  │
 └──────┬──────────────┬─────────────────────┬─────────────────┘
        │ fetch stream │ fetch (Bearer JWT)  │ HTTPS
 ┌──────▼──────────────▼────────────────────────────────────────┐
 │ apps/api (Hono)                                              │
 │  every route  verify the JWT (JWKS), load the profile        │
 │  /api/me      own account details                            │
 │  /api/admin/* accounts; Supabase admin API (admin only)      │
 │  /api/cvs/*   CRUD, merge-patch save, versions, restore      │
 │  /api/cvs/:id/pdf   renderCv() ──► Chromium ──► PDF          │
 │  /api/ai/suggest    Anthropic stream ──► text stream         │
 └──────┬───────────────────────────────────────┬───────────────┘
        │ Drizzle                               │ HTTPS
 ┌──────▼──────────┐                    ┌───────▼─────────┐
 │ Supabase        │                    │ Claude API      │
 │ Postgres        │                    └─────────────────┘
 │ auth.users      │
 │ cvs (jsonb)     │
 │ cv_versions     │
 │ profiles        │
 └─────────────────┘
```

In development Vite proxies `/api` to the API, so the browser sees one origin. In production the API serves the built web app from the same
origin (`WEB_DIST`), so there is no CORS to configure and one container to deploy.

## 4. Data model

### The CV document (`@cv/schema`)

A CV is one JSON document. Sections are keyed by id; two ordered lists say which
sections appear in the main column and which in the sidebar.

```ts
type CvDoc = {
  template: string;                       // a template id from @cv/render
  style: { accent?: string; text?: string; background?: string; font?: string; headerFont?: string; secondary?: string; link?: string; fontSize?: number; pageSize?: "a4" | "a5" | "letter" | "legal"; pageNumbers?: boolean };
  layout: { main: string[]; side: string[] };
  sections: Record<string, Section>;
};

type Section =
  | { type: "profile"; fullName; headline; email; phone; location; links: string[] }
  | { type: "text";    label; html }
  | { type: "dated";   label; items: { id; title; org; start; end; html }[] }
  | { type: "skills";  label; items: { id; name; level: 0..5 }[] };
```

- Templates are data plus a render function. A template supplies default style tokens;
  `doc.style` holds only what the user changed, so **switching template keeps the user's
  colours and font**.
- A template can place sections itself: it names what goes in its side column (`sidebar`) and header
  (`header`), and `placeSections` draws the CV that way without changing the saved `layout`. The
  editor moves and adds sections by the columns on screen.
- Rich text fields (`html`) are sanitised on the server with an allow-list of tags
  (`p, ul, ol, li, strong, em, a, br`).

### Tables (`@cv/db`)

| Table         | Columns                                                                                                                 | Notes                                       |
| ------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| `profiles`    | `user_id` → `auth.users`, `role`, `suspended_at`, `setup_pending`, name, headline, phone, country, state, city, `photo` | One per account, made on its first request. |
| `auth.users`  | owned by Supabase Auth                                                                                                  | Never written by the app.                   |
| `cvs`         | `id uuid`, `user_id uuid` → `auth.users`, `title`, `doc jsonb`, `created_at`, `updated_at`                              | One row per CV.                             |
| `cv_versions` | `id uuid`, `cv_id`, `doc jsonb`, `reason`, `created_at`                                                                 | Snapshots.                                  |

All three tables have row level security on, no policies and no privileges for the `anon` and
`authenticated` roles, so Supabase's data API cannot read them. The API connects as the database
owner (which bypasses RLS) and scopes every query to the verified user id itself.

### Accounts, roles and suspension

- Two roles, `user` and `admin`. A unique index allows one admin, made with `pnpm admin:set <email>`
  (or `pnpm db:seed` on a local database). No HTTP route can change a role.
- `requireUser` loads the profile on every request, so a suspended account gets `403 {"error":"suspended"}`
  even with a token it already holds. Role and suspension come from the database, never the token.
- Suspend writes the database before banning in Supabase, restore lifts the ban before clearing the
  database: a failure leaves the account blocked.
- `SUPABASE_SERVICE_ROLE_KEY` is read only in `apps/api/src/services/accounts.ts`.
- A new CV's profile section is copied once from the account; later changes do not touch existing CVs.
- There is no public sign-up (it is turned off in Supabase). The admin invites by email, which creates
  the account with `setup_pending` set. The link opens `/accept-invite`, which verifies it only when a
  button is pressed, then collects a password, name and contact info. `setup_pending` sends the web app
  there until that is done; it does not block other routes.
- Signed in, `/login` and `/accept-invite` go to the CV list, and an invitation link opened then is
  not used. The exception is an account still in setup, which `/accept-invite` keeps for the steps.
- Supabase will not invite a confirmed account again, so resending to someone who accepted but did not
  finish replaces the account, and is refused if it holds a CV.

Snapshot policy: before a save, if the newest snapshot is older than 10 minutes, the
current document is copied to `cv_versions`. A restore also snapshots first, so it can
be undone.

## 5. API

All routes except `/health` need a Supabase access token (`Authorization: Bearer`). Every CV query is scoped
to the signed-in user. A suspended user gets 403 on every route; `/api/admin/*` needs the admin role.

| Method | Path                                       | Body / result                                                                  |
| ------ | ------------------------------------------ | ------------------------------------------------------------------------------ |
| GET    | `/health`                                  | `{ ok: true }`                                                                 |
| GET    | `/api/cvs`                                 | `[{ id, title, updatedAt }]`                                                   |
| POST   | `/api/cvs`                                 | `{ title, doc? }` → new CV: from `doc` (an import), or filled from the account |
| GET    | `/api/cvs/:id`                             | `{ id, title, doc, updatedAt }`                                                |
| PATCH  | `/api/cvs/:id`                             | JSON merge patch (RFC 7386) on `{ title, doc }`; result validated with zod     |
| DELETE | `/api/cvs/:id`                             | 204                                                                            |
| GET    | `/api/cvs/:id/versions`                    | `[{ id, reason, createdAt }]`                                                  |
| POST   | `/api/cvs/:id/versions/:versionId/restore` | restored CV                                                                    |
| POST   | `/api/cvs/:id/pdf`                         | `{ title, doc }` → `application/pdf`, with the CV attached                     |
| POST   | `/api/ai/suggest`                          | `{ task, text, context? }` → streamed `text/plain`                             |
| GET    | `/api/me`                                  | own details, email, role and whether setup is pending                          |
| PATCH  | `/api/me`                                  | name, headline, phone, country, state, city, photo (`null` removes it)         |
| GET    | `/api/admin/users`                         | every account with role, status, join and invite dates and number of CVs       |
| POST   | `/api/me/setup`                            | name, headline and contact info; ends an invitee's setup                       |
| POST   | `/api/admin/invitations`                   | `{ email }` → 204; Supabase emails the invitation                              |
| POST   | `/api/admin/users/:id/resend-invitation`   | 204, only while setup is pending                                               |
| POST   | `/api/admin/users/:id/suspend`             | 204                                                                            |
| POST   | `/api/admin/users/:id/restore`             | 204                                                                            |
| POST   | `/api/admin/users/:id/reset-password`      | 204; Supabase emails the link                                                  |
| DELETE | `/api/admin/users/:id`                     | 204                                                                            |

**Saving.** The editor sends only what changed, as a merge patch, one second after the
user stops typing. Arrays are replaced whole (that is how merge patch works), which is
fine because a section's item list is small.

## 6. AI

One streaming endpoint, `POST /api/ai/suggest`, with a fixed set of tasks:

| Task        | Input                                   | Output                                                         |
| ----------- | --------------------------------------- | -------------------------------------------------------------- |
| `summary`   | the CV's profile and experience as text | a 3–4 sentence professional summary                            |
| `improve`   | one description                         | the same content, clearer and with stronger verbs              |
| `proofread` | one description                         | the text with spelling and grammar fixed, nothing else changed |
| `skills`    | the CV as text                          | a comma-separated list of relevant skills                      |

- Model `claude-opus-5-6`, adaptive thinking (always on for this model), `effort: "medium"`.
  The user reads the result in the AI panel and chooses **Insert**; nothing is written
  to the CV without that click.
- Server-side refusal fallback is on (`fallbacks: "default"`), so a declined request is
  retried by the API on a suitable model inside the same call.
- The API streams plain text (`streamText`); if the browser disconnects, the Anthropic
  request is aborted.
- Claude Opus 5.6 requires the organisation's 30-day data retention setting; under zero
  data retention, switch the model constant to `claude-opus-5-5`.
- Credentials: `ANTHROPIC_API_KEY` in the API's environment (a secret in CI and in the
  host). On a developer machine `ant auth login` works instead of a key.

## 7. PDF

`POST /api/cvs/:id/pdf` renders the CV with `renderCv()`, loads it into Chromium with
`page.setContent()` and returns `page.pdf({ preferCSSPageSize: true, printBackground: true })` (the document's `@page` rule sets the paper size).
Page numbers are Playwright's footer (`pageFooter()`), not a CSS `@page` margin box: Chromium writes a
margin box before the page, so a parser would read the number before the name.
One browser is launched on first use and reused; each request gets its own page.
The host needs Chromium (`pnpm --filter @cv/api exec playwright install --with-deps chromium`,
or the Playwright Docker image).

The finished PDF carries the CV as an attached file, `cv-editor.json`, which is what lets the app
import it again (`services/cvFile.ts`).

Screening systems read the PDF's text in the order the file holds it. `services/pdf-text.test.ts`
exports every template and checks that order; the CSS rules it rests on are noted at the top of
`packages/render/src/templates.ts`.

## 8. CI pipeline (`.github/workflows/ci.yml`)

Runs on pushes to `main` and on pull requests; a newer push cancels the older run.

1. Check out, set up pnpm and Node 24 with the pnpm store cached.
2. `pnpm install --frozen-lockfile`
3. `pnpm biome ci .` (lint + format check)
4. `pnpm turbo typecheck`
5. `pnpm --filter @cv/db migrate` against a Postgres 17 service container
6. Install Playwright's Chromium, allow it user namespaces (AppArmor; its sandbox stays on), then
   `pnpm turbo test` (API tests use that database and export real PDFs)
7. `pnpm turbo build`

Deployment is not a CI job: Render deploys `main` once these checks pass (`render.yaml`; steps in the
README, "Render (free plan)").

## 9. Deployment options

The app is one Node process (API + built web app) plus Postgres. Any of these work:

| Option                                                                              | Fit                                                                                                |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Fly.io / Railway / Render (Docker) + managed Postgres                               | Simplest. One container from the Playwright base image; deploy job runs on `main` after CI passes. |
| A VPS with Docker Compose                                                           | Cheapest; you run Postgres and backups yourself.                                                   |
| Split: web on a static host (Vercel, Netlify, Cloudflare Pages), API in a container | Only if you need the web app on a CDN; needs CORS and cross-site cookies.                          |

## 10. Roadmap

1. **This scaffold**: auth, CV CRUD, editor with live preview, autosave, two templates,
   AI suggestions, PDF, versions, CI.
2. Template picker and style controls (accent colour, font) in the editor UI.
3. Drag-and-drop section ordering between main column and sidebar.
4. Import a CV from another app (PDF/DOCX → text → Claude structured output → `CvDoc`). Importing a
   PDF exported from this app is done: the browser reads the CV attached to it.
5. Public share link (read-only rendered HTML), Word export.
6. Rate limits and usage caps on the AI endpoint.
