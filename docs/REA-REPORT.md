# REA investigation of VisualCV, and how it shaped this project

This document is the full context for continuing work on this repository in a new Claude Code
session. It covers:

- **Part A:** what the investigation found about how VisualCV creates, edits, renders and
  exports CVs (the detailed findings).
- **Part B:** how the investigation was run, which REA tools worked and which failed.
- **Part C:** how each finding maps onto the design of this project.
- **Part D:** the current state of the code, how to run it, known gaps and the next steps.

The original, shorter findings report is kept in
[research/visualcv-findings.md](research/visualcv-findings.md). The architecture of this project
is in [ARCHITECTURE.md](ARCHITECTURE.md).

> **Ground rule for this project.** We reuse VisualCV's _architecture patterns_ (document model,
> templates as data, one streaming AI endpoint, server PDF). We do **not** copy its look, template
> names, template designs, copy text or assets. Our templates (`classic`, `split`) are original.

Labels used in Part A: **[O]** observed (in the shipped code or in captured traffic), **[I]**
inferred, **[?]** unknown.

---

## Part A — Findings

### A.1 Scope and evidence

Investigation dates: 2026-12-21, with REA (Reverse Engineer Anything) 7.2.0.

Two phases:

1. **Static / anonymous** — the public marketing site and the app's `/signup` and `/login`
   pages, with no account. The editor code ships in the same single-page-app bundle as the login
   page, so its client logic could be read statically.
2. **Signed-in session** — a free-plan account editing the user's own CV, driven by Playwright,
   with VisualCV's traffic recorded as a HAR (tokens, cookies and token-like parameters removed
   before saving) and analysed by REA. Every change was reverted afterwards with Version History.

| Evidence                                                              | Value                                                                     |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Browser capture of `app.visualcv.com/signup` and `/login`             | `ev_8eef42c4a1cd2397cdcf693979e33e79beaa61561ea704fc5951e05948f0d540`     |
| REA JavaScript analysis (partial, see A.12)                           | `ev_1c50355d96884265c258151dfbcf2986e3e9f9a12ed66c5c5ed0f729b268b34a`     |
| Signed-in network capture, 22 records (`inspect-web-network-capture`) | `ev_dc24809116da26eb55eba25fcc6362f822f781e2f67f32cb54527b82fa6a2cc7`     |
| Main bundle `build/app.099f96763242efd22964.js` (5.0 MB)              | sha256 `32a3f4d1d97b9903d0a32635ae7a408f2ee86b7856322d3acf8df75223961948` |

The evidence IDs live in REA's local store on the machine where the investigation ran. The raw
HARs, browser profiles and any files that contained CV text were deleted after analysis.

### A.2 Front-end architecture

- **[O]** React single-page app at `app.visualcv.com`: React Router, Redux Toolkit,
  styled-components (about 1,850 `sc-` component IDs), axios, sanitize-html, Sentry.
- **[O]** Rich text: TinyMCE 8.1.2 loaded from cdnjs.
- **[O]** The same code serves the white-label "Workstory" brand and custom domains.
- **[O]** AWS WAF bot protection with a captcha; each API call sends an `x-aws-waf-token` header.
- **[O]** Payments: Recurly and Paddle. Analytics: PostHog, GTM, Meta, Bing, Pinterest and Reddit
  pixels.

### A.3 Hosts and back-end

Hosts come from one config function keyed on the current hostname **[O]**:

| Host / path                                             | Role                                          |
| ------------------------------------------------------- | --------------------------------------------- |
| `https://api.visualcv.com/app/`                         | Main REST API                                 |
| `api.visualcv.com/private/`, `/public/`                 | Other API areas                               |
| `auth.visualcv.com/users/auth/{google_oauth2,linkedin}` | Social sign-in                                |
| `pdf.visualcv.com/owned/{cvId}`                         | PDF export of your own CV (sent with the JWT) |
| `pdf.visualcv.com/{cv.url}`                             | PDF of a public CV                            |
| `app.visualcv.com/word/{cvId}`                          | Word export (Pro only)                        |
| `my.visualcv.com/{url}`                                 | Public web CV, server-rendered HTML           |

- **[O]** `api.visualcv.com/app/*` sits behind CloudFront and nginx. The `x-runtime` and
  `x-request-id` response headers are typical of Rails **[I]**.

### A.4 Authentication and the request wrapper

- **[O]** JWT sent as `Authorization: Bearer <token>`.
- **[O]** Sliding session: the client reads a fresh token from every response's
  `authorization` header (`/Bearer (.+)/`) and stores it, so the session renews on each request.
- **[O]** One axios wrapper does all calls: `(method, path, body, {signal, background})`. It
  shows a global progress bar unless `background: true`, logs
  `Original request: METHOD /path` on errors, and handles 401/403 by signing the user out.
- **[O]** Session endpoints: `POST session` (sign in), `DELETE session` (sign out),
  `POST user` (sign up), `POST password/request_reset`, `password/reset`, `password/set`,
  `PATCH password`, `POST users/email_confirmation`, `POST users/unsubscribe`.

### A.5 Complete API inventory (static, from the bundle)

Every call site of the request wrapper, as `method path` (`:x` = a value filled in at runtime).
Paths are relative to `https://api.visualcv.com/app/`.

**Account**

- `GET user`, `POST user`, `PATCH user`, `PATCH profile`, `PATCH password`
- `DELETE user?user[deletion_reason]=:x&user[deletion_feedback]=:x`
- `POST session`, `DELETE session`
- `POST password/request_reset`, `POST password/reset`, `POST password/set`
- `GET stats`

**CVs**

- `GET cvs`, `POST cvs`, `GET cvs/:x`, `PATCH cvs/:x`, `DELETE cvs/:x`
- `POST cvs/:x/duplicate`, `POST cvs/:x/toggle_pinned`, `GET cvs/:x/stats`
- `POST cvs/:x/reset` (`{style}`, restore template defaults), `POST cvs/:x/reset_branding`
- `GET cvs/:x/versions`, `GET cvs/:x/versions/:x`, `POST cvs/:x/restore`

**Creation helpers**

- `GET samples/popular`, `POST samples/search_by_query`, `POST samples/:x/import`
- `GET parsings/:x` (polled), `POST parsings/:x/finish` (resume import)
- `POST ai_entries` (structured entries from AI output)

**AI**

- `POST suggestions` (streaming; see A.8). Not in the wrapper list because it uses `fetch` +
  `ReadableStream` directly.

**Assets and journal**

- `GET assets`, `POST assets`, `DELETE assets/:x` (images, logos, portfolio items)
- `GET journal_entries`, `POST journal_entries`, `GET/PATCH/DELETE journal_entries/:x`
  (a "work journal" feature, separate from CVs)

**Billing**

- `GET billing_info`, `PATCH billing_info`, `PATCH billing_business`, `POST purchases`
- `PATCH subscriptions/:x`, `POST subscriptions/:x/cancel`, `POST subscriptions/:x/reactivate`

**Paid human services**

- `GET/PATCH cv_services/:x/questionnaire`, `POST cv_services/:x/questionnaire/complete`,
  `POST cv_services/:x/confirm`

**Company (B2B / career-services accounts)**

- `GET company`, `PATCH company/features`, `GET company/samples`, `GET company/stats?period=:x`
- Users: `GET/POST company/users`, `POST company/users/search?...`, `GET/PATCH/DELETE
  company/users/:x`, `POST company/users/:x/reinvite`, `POST company/users/resend_invitations`
- A member's documents: `company/users/:x/cvs`, `.../cvs/:x`, `.../cvs/:x/duplicate`,
  `.../resumes?...`, `.../resumes/search`, `.../cover_letters?...`, `.../cover_letters/search`,
  `.../journal_entries...`, `.../assets`, `.../samples/:x/import`, `.../sponsorships`
- Invitations: `GET company/invitations/:x`, `GET company/invitations/sent`,
  `POST company/invitations/{accept,decline,join,resend}`
- `company/projects`, `company/sponsorships`, `company/sponsorships/assign`,
  `POST company/autologin`

**Calls seen in the signed-in session** **[O]**:
`GET /app/user`, `/app/cvs`, `/app/assets`, `/app/journal_entries` on editor load;
`GET /app/cvs/{id}`; `PATCH /app/cvs/{id}` (3 calls); `POST /app/suggestions`;
`GET /app/cvs/{id}/versions`, `GET /app/cvs/{id}/versions/{versionId}`;
`POST /app/cvs/{id}/restore`.

### A.6 The CV data model

A CV is one JSON document. Shape as returned by `GET cvs/{id}` **[O]**:

```text
{
  id, name, url, theme,
  style: { "@primary": "#…", "@secondary": "#…", "@background": "#…", "@header-font": …, … },
  sections: { [sectionKey]: Section },
  main_order: [sectionKey, …],      // sections in the main column, in order
  side_order: [sectionKey, …],      // sections in the sidebar, in order
  published, indexable, downloadable, exportable, publishable, watermarked,
  views, created_at, updated_at
}
```

Section shapes **[O]**:

| Key                    | Type          | Content                                                                                                    |
| ---------------------- | ------------- | ---------------------------------------------------------------------------------------------------------- |
| `profile`              | profile       | `content: { full_name, headline, email, phone, location, thumb, websites[], website, date }`, plus `label` |
| `summary`              | text story    | `content: { description }` (HTML), `label`                                                                 |
| `positions`            | dated stories | `contents[]: { title, organization, organization_url, description (HTML), start_date, end_date }`, `label` |
| `degrees`              | dated stories | same as positions, plus `page_break`                                                                       |
| `strengths`            | competencies  | `contents[]: { name, level (number), description }`, `label`                                               |
| `strengths__s58DehwJa` | same type     | Extra sections of an existing type get a random suffix (this one was "Languages")                          |

- **[O]** Section type names in the code: `text_story`, `dated_story` / `dated_stories`,
  `profile`; skills are called `strengths`.
- **[O]** Flags like `downloadable`, `exportable`, `publishable`, `watermarked` drive the paywall
  per CV.

### A.7 Creating a CV

| Path                         | Client route                                            | Backend                                                                                                                  |
| ---------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Blank                        | `/resumes/new`                                          | `POST cvs {cv}`                                                                                                          |
| From a sample                | `/resumes/new/samples`                                  | `GET samples/popular`, `POST samples/search_by_query`, `POST samples/:id/import {style}`                                 |
| Copy                         | `/resumes/new/copy`                                     | `POST cvs/:id/duplicate`                                                                                                 |
| Import PDF / LinkedIn export | `/onboarding/import-resume`                             | upload to `parsings`, poll `GET parsings/:id?cv_id=` until `status: "finished"`, then `POST parsings/:id/finish {cv_id}` |
| AI-written for a target role | `/resumes/new/target-role`, `/onboarding/create-resume` | AI pipeline (A.8)                                                                                                        |

- **[O]** Import polling runs in the background (`background: true`) with an `AbortSignal`.
- **[?]** The server-side resume parser is not visible.

### A.8 AI features

**One streaming endpoint** **[O]**: `POST suggestions` with `Accept: text/event-stream` and body
`{ suggestion: { task, entry, exclude?, target_role?, work_industry? } }`.

- The reply is typed `text/event-stream` but arrives as **raw text chunks, not SSE `data:`
  frames**. The client reads it with `fetch` + `ReadableStream`, appends chunks, and treats a
  known error marker as a failure.
- The client recognises refusal phrases such as "Unable to generate" and
  "No candidate input provided" and treats them as failed generations.

Tasks (`params.task`) **[O]**:

| Task                                                                 | Input                                                                                                                               |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `generate_summary`                                                   | A plain-text digest the client builds from the profile, degrees and the two most recent jobs, with HTML stripped (observed: 3.8 KB) |
| `improve_work_experience`                                            | One job description                                                                                                                 |
| `proofread_entry`                                                    | One entry                                                                                                                           |
| `generate_education_description`                                     | One degree                                                                                                                          |
| `suggest_achievements`, `suggest_responsibilities`, `suggest_skills` | `{entry, exclude, target_role}`; `exclude` holds suggestions already shown so they aren't repeated                                  |

- **[O]** In the target-role flow every call also sends `target_role` and `work_industry`.
- **[O]** UI after generation: **Discard / Regenerate / Accept**. Discard sends no request.
- **[O]** "Generate a whole resume" runs in stages the UI calls "reviewing" and "writing":
  1. In parallel: improve each job description (or generate a missing one), generate education
     descriptions, proofread the remaining sections.
  2. `POST ai_entries {ai_entry: {…, kind: "work_history" | "education", content}}` turns the
     text into structured entries.
  3. Assemble `positions` and `degrees` and create the CV with `POST cvs`.
- **[?]** The model and provider are not visible.

### A.9 Editing and saving

- **[O]** Click-to-edit on a live preview (UI string `click_any_section_to_edit`).
- **[O]** Optimistic saves: local state changes first, then `PATCH cvs/:id`, and the server's
  reply replaces the local copy. On error, a toast.
- **[O]** Two kinds of PATCH were observed:
  - **Text edit:** sends the _entire_ CV object (all metadata and every section).
  - **Template change:** sends only `{cv: {id, theme, style}}`.
- **[O]** No per-field update endpoint exists.
- **[O]** Sections reorder with native HTML5 drag and drop.
- **[O] Bug 1 — template switch loses colours.** Switching template replaces the user's
  colours with the new template's defaults. Quartz → Summit → Quartz lost the custom colours;
  switching back does not restore them.
- **[O] Bug 2 — phantom saves.** Focusing a TinyMCE description and leaving it triggers a save
  with no real change: TinyMCE re-encodes characters (`ó` becomes `&oacute;`) and the whole CV
  is PATCHed.

### A.10 Versions

- **[O]** `GET cvs/:id/versions` returns `[{id, snapshot_at, created_at}]`.
- **[O]** Opening one routes to `/cvs/{id}/history/{versionId}` and calls
  `GET cvs/:id/versions/:versionId`, which returns a full CV object.
- **[O]** Restore asks for confirmation, then `POST cvs/:id/restore {cv: {version_id}}` and
  returns the restored CV.
- **[O]** Three PATCHes in about six minutes added no new versions. **[I]** Snapshots are taken
  at intervals, not on every save.

### A.11 Templates and rendering

- **[O]** 39 resume templates: 36 "professional" and 3 "business", each with a `_cl`
  cover-letter variant, plus one free cover-letter template.
- **[O]** A template is a data object, not code:
  `{ name, tier, type, fixedSections, sidebarSections, styles, fixedStyles, fullWidth }`.
  - `styles` — user-changeable: `@header-font`, `@body-font`, `@body-font-size`, `@primary`,
    `@secondary`, `@link`, `@background`, `@bg-url`, `@logo-url`, `@section-margins`,
    `@article-margins`, `@landscape`.
  - `fixedStyles` — template-only: `@tertiary`, `@body`, `@subtle`, `@faint`,
    `@sidebar-width`, `@competency-size`, `@competency-style`, `@article-spacing`,
    `@horizontal-spacing`, `@header-spacing`, `@timeline-offset`, `@timetable-gap`,
    `@timetable-width`, `@page-margin-top`, `@page-margin-bottom`, and similar.
- **[O]** Each value resolves as `cv.style[key] || template.styles[key]`.
- **[O]** The editor preview renders in the browser with styled-components. Page width is
  1020px, 1443px in landscape, 100% for full-width templates. Fonts come from Google Fonts.
- **[I]** The `@…` names suggest the server renderer uses the same values as LESS variables.

### A.12 Output: PDF, Word, public page

- **[O]** No PDF library in the bundle (no jsPDF, html2canvas, pdf.js): PDFs are made on the
  server.
- **[O]** Word export at `app.visualcv.com/word/{cvId}`, gated behind Pro
  (`reason=pro-word-feature`).
- **[O]** Public CV at `my.visualcv.com/{url}` is server-rendered. Its small `cv-viewer.js` adds a
  portfolio lightbox (images, YouTube) and view tracking via `navigator.sendBeacon("/{url}/track")`.
- **[O]** On the free plan with a pro template, "Download PDF" opens
  `?modal=upgrade&reason=pro-template`; no request to `pdf.visualcv.com` was made, so the PDF
  renderer was never observed.
- **[I]** PDF is probably the same server HTML printed by a headless browser (the
  `@page-margin-*` values point that way).

### A.13 Paywalls

- **[O]** Gated: pro templates (`reason=pro-template`), Word export, PDF download
  (`pdfDownloadAvailable`), sharing, `free_tier` limits.
- **[O]** Paid human services (resume writing, review, accelerator) via `cv_services/*`
  questionnaires.

### A.14 Unknowns and limits

- **REA's static graph is partial.** On the 5 MB bundle it hit its limit of 524,288 alias states
  and recovered no route records. The endpoint and model facts come from read-only string
  extraction of the captured bundle, which REA's guidance recommends when its graph falls short.
- **Never observed:** the server PDF renderer, the resume parser, the AI model or provider, how
  versions are stored server-side.
- **Not completed in the session:** an automated headline edit did not save (typing into that
  field from Playwright did not stick). The save mechanism was still shown by the PATCH that the
  TinyMCE field triggered.

---

## Part B — How the investigation was run

### B.1 Tooling installed on the investigation machine

| Tool                           | Version | Notes                                                                                                                                           |
| ------------------------------ | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| REA (`rea-agents`, global npm) | 7.2.0   | Needs Node ≥ 24.22.1. Registered as an MCP server (`rea`) in `~/.claude.json`; skill installed at `~/.claude/skills/reverse-engineer-anything`. |
| Node.js                        | 24.22.3 | Upgraded with winget for REA.                                                                                                                   |
| Ghidra                         | 12.2    | `GHIDRA_INSTALL_DIR` user env var. Not needed for this web target.                                                                              |
| JDK (Temurin)                  | 25      | Set only in REA's MCP env (`JAVA_HOME`), user `JAVA_HOME` left on JDK 19.                                                                       |
| Frida                          | —       | Its npm install script was blocked; reinstall with `npm install -g rea-agents --allow-scripts=frida` if needed.                                 |

### B.2 REA commands used

- `rea setup`, `rea doctor` — install and health check (Ghidra reported healthy).
- `capture-browser-scenario` — anonymous captures of the marketing site and `/signup`, `/login`.
  The first run hit `max_total_event_allocation_bytes`; raising the limits and capturing
  `app.visualcv.com` directly worked. Scenario JSON was passed on stdin (`-`);
  `wait_for_timeout` needs `duration_ms`.
- `export-web-scripts` — pulled the main bundle.
- `analyze-javascript-application` / `inspect-analysis-view` — partial (alias-state limit).
- `list-browser-targets`, `observe-web-session`, `inspect-web-page` — attaching to a signed-in
  browser.
- `inspect-web-network-capture` — analysed the HAR from the signed-in session.
- `guidance` — REA's own recommendations (it suggested string extraction when the graph is
  partial).

### B.3 What failed, and the workaround

| Problem                                                                                                 | Workaround                                                                        |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Static graph limit on the 5 MB bundle                                                                   | `grep`-style string extraction of endpoints, task names and template data         |
| `capture-browser-scenario` in **connect** mode: unclassified `execution_failure` on Edge and Chrome     | Plain Playwright `chromium.connectOverCDP(...)` with the same options worked      |
| `inspect-web-page` long passive captures (5 and 10 min) lost the debugging connection and saved nothing | Short (60 s) captures worked; final recording done with our own Playwright script |
| Typing into the headline field from Playwright did not save                                             | Not resolved; the description field was used instead                              |

The final signed-in recording used Playwright from REA's bundled `playwright-core`, connected
over CDP to a browser the user had signed into themselves (Claude never entered credentials).
The script recorded a HAR, stripped tokens/cookies, made edits, triggered AI, opened versions,
switched template, tried PDF, then restored the pre-session version.

These REA issues (connect-mode failure, passive capture disconnect) are worth reporting
upstream.

---

## Part C — From findings to this project's design

| VisualCV finding                                                   | What we do instead (and where)                                                                                                                                                                              |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One JSON document per CV with `main_order` / `side_order`          | Same idea: `CvDoc { template, style, layout: { main, side }, sections }` — `packages/schema/src/index.ts`                                                                                                   |
| Sections keyed by id, a few types                                  | Four types: `profile`, `text`, `dated`, `skills` — same file                                                                                                                                                |
| Templates are data (`styles`, `fixedStyles`, sidebar sections)     | `Template { id, name, columns, defaults, css }` — `packages/render/src/index.ts`                                                                                                                            |
| Style value = `cv.style[k] ?? template.default`                    | Same: `{ ...template.defaults, ...doc.style }`                                                                                                                                                              |
| **Bug 1:** template switch wipes user colours                      | `doc.style` holds only user overrides and is never reset on template change (tested in `render.test.ts`)                                                                                                    |
| Text edits PATCH the whole CV                                      | JSON Merge Patch (RFC 7386) with only what changed, 1 s debounce — `diffPatch` / `mergePatch` in `packages/schema/src/merge-patch.ts`, autosave in `apps/web/src/editor/Editor.tsx`                         |
| **Bug 2:** TinyMCE re-encodes text, causing phantom saves          | TipTap (clean HTML out), server-side `sanitize-html` allow-list (`apps/api/src/services/sanitize.ts`), and the client skips empty diffs                                                                     |
| Client preview (styled-components) vs separate server PDF renderer | One renderer (`renderParts` / `renderCv`) used by the editor (a shadow root), the thumbnails and PDF preview (a sandboxed `<iframe srcdoc>`) **and** the PDF (`apps/api/src/services/pdf.ts`)               |
| JWT in headers, refreshed per response                             | Supabase Auth: `supabase-js` refreshes the access token, the API verifies it per request (`apps/api/src/middleware/auth.ts`). Same origin: Vite proxies `/api` in dev, the API serves the web build in prod |
| One streaming `POST suggestions` with a `task` field               | Same: `POST /api/ai/suggest { task, text, context }` → streamed `text/plain` — `apps/api/src/routes/ai.ts`                                                                                                  |
| Raw chunks labelled `text/event-stream`                            | Honest `text/plain` via Hono `streamText`                                                                                                                                                                   |
| Refusals detected by matching phrases                              | `stop_reason === "refusal"` from the API, plus server-side fallback (`fallbacks: "default"`)                                                                                                                |
| Discard / Regenerate / Accept                                      | Insert / Discard; nothing changes until Insert — `apps/web/src/editor/AiButton.tsx`                                                                                                                         |
| Versions at intervals + restore                                    | Snapshot if newest is > 10 min old, plus one before every restore — `apps/api/src/routes/cvs.ts`                                                                                                            |
| Server PDF, headless browser (inferred)                            | Playwright Chromium `page.pdf()`, one shared browser                                                                                                                                                        |
| Resume import via `parsings` polling                               | Roadmap: PDF/DOCX → text → Claude structured output → `CvDoc`                                                                                                                                               |
| `ai_entries` structured AI output                                  | Roadmap: use structured outputs instead of a second endpoint                                                                                                                                                |

---

## Part D — Project state and how to continue

### D.0 Accounts (added 2026-12-24)

This subsection is newer than the rest of Part D; see `docs/ARCHITECTURE.md` for the design.

- Roles `user` and `admin`, a Users page at `/admin`, suspension, delete and password reset; account
  settings at `/settings`; new CVs start with the account's details.
- Setup is in the README ("Accounts and the admin"): `SUPABASE_SERVICE_ROLE_KEY`, `APP_URL`, redirect
  URL, custom SMTP, migration, `pnpm admin:set`.
- Never tried against real Supabase: suspend, delete, reset and change-of-email emails.
- With a local database the Users page lists only accounts copied into it, while suspend and delete
  still act on the real Supabase account.
- Run API tests on a throwaway database (`cv_test`): they add accounts and demote the admin.
- Known gaps: a failed suspend does not say the account is already blocked in the app; a deleted
  user still signed in sees a raw 401; `pnpm admin:set` accepts a suspended account.

### D.1 Repository

- Location: `Desktop\cv-editor` (git repo, not yet pushed to GitHub).
- Branches:
  - `main` — `63bffc8` _Scaffold CV editor monorepo_.
  - `feat/db-seed` — `c26efda` _Add local seed script with demo user and sample CV_ (on top of
    main, not merged). This file is added on top of that branch.
- To publish: create an empty GitHub repo (no README), then
  `git remote add origin <url>` and `git push -u origin main` (and the feature branch).

### D.2 Stack (versions as installed)

Node 24.22 · pnpm 12.30.1 (via Corepack, `packageManager` field) · Turborepo 2.11 ·
TypeScript 7.1 (native compiler) · Biome 2.6 · Vitest 5.1 · React 19.3 · Vite 8.4 ·
React Router 8.5 (`RouterProvider` from `react-router/dom`) · TanStack Query 5 · TipTap 3.35 ·
Hono 5.0 + `@hono/node-server` 2.1 · zod 4.6 · Drizzle ORM 0.45 / drizzle-kit 0.31 · pg 8 ·
`@supabase/supabase-js` · `jose` · `@anthropic-ai/sdk` 1.24 · Playwright 1.66 ·
sanitize-html 2.19 · PostgreSQL 17 (Docker).

### D.3 Layout

```
apps/api/src
  index.ts            starts the server (PORT, default 3000)
  app.ts              Hono app: /health, /api/cvs, /api/ai, /api/me, /api/admin, static web build (WEB_DIST)
  middleware/auth.ts  Supabase JWT check (JWKS via jose) + requireUser / requireAdmin
  middleware/ratelimit.ts  per-user request limits
  routes/cvs.ts       CV CRUD, merge-patch save, versions, restore, PDF
  routes/ai.ts        POST /api/ai/suggest, streaming Claude
  routes/me.ts        account profile
  routes/admin.ts     user management
  services/accounts.ts  Supabase admin calls
  services/pdf.ts     shared Chromium, htmlToPdf()
  services/sanitize.ts  rich-text allow-list
  scripts/seed.ts     sample CV for the account in SEED_EMAIL (pnpm db:seed)
  scripts/set-admin.ts  pnpm admin:set <email>
  app.test.ts         integration tests (need DATABASE_URL)
apps/web/src
  main.tsx      router + session guard
  api.ts        fetch helpers, auth client, streaming suggest()
  Login.tsx, Dashboard.tsx
  editor/Editor.tsx       state, undo/redo, autosave, template/style/history panels, section handlers
  editor/PageCanvas.tsx   the CV in a shadow root: typing on the page, hover/selection, overlay
  editor/Controls.tsx     section, entry and photo bars that float over the page
  editor/InlineRich.tsx   TipTap editor that takes the place of one description block
  editor/Popovers.tsx, AiPopover.tsx, AddSectionMenu.tsx   link/level boxes, AI box, add-section menu
  editor/fields.ts, structure.ts   where a piece of text lives and how entries/sections move (+ tests)
  editor/AiAssist.tsx     streams a suggestion, diff, Use this/Dismiss
  editor/text.ts          textToHtml, htmlToText, cvToText (+ test)
packages/schema  zod CvDoc, starterDoc(), AI_TASKS, mergePatch/diffPatch (+ tests)
packages/render  templates (classic, split), renderCv() (+ tests)
packages/db      Drizzle schema (cvs + cv_versions, users in Supabase `auth.users`), migrate.ts, drizzle/
```

Workspace packages export `.ts` source directly (`"exports": { ".": "./src/index.ts" }`). The API
runs with plain `node src/index.ts` (Node 24 type stripping), so:

- relative imports **must** end in `.ts`;
- no TypeScript-only runtime syntax (`erasableSyntaxOnly`: no enums, namespaces, parameter
  properties);
- no JSX in anything the API imports (that's why `@cv/render` uses template strings, not React).

### D.4 Commands

```sh
corepack enable
pnpm install
cp .env.example .env           # set the Supabase and database values
docker compose up -d           # Postgres 17 on :5432 (user/pass/db: cv/cv/cv)
pnpm db:migrate
pnpm db:seed                   # sample CV for SEED_EMAIL (create the account in Supabase first)
pnpm dev                       # web :5173 (proxies /api), API :3000
pnpm lint | format | typecheck | test | build
pnpm db:generate               # after editing packages/db/src/schema.ts
pnpm --filter @cv/api exec playwright install chromium   # for PDF export
```

Environment variables (`.env.example`): `DATABASE_URL`, `SUPABASE_URL`, `VITE_SUPABASE_URL`,
`VITE_SUPABASE_PUBLISHABLE_KEY`, `ANTHROPIC_API_KEY`, `PORT`, `SEED_EMAIL`; in production also
`WEB_DIST=../web/dist` and `NODE_ENV=production`.

### D.5 What has been verified

- `biome ci`, `typecheck` (all 5 packages), `test`, `build` all pass.
- API integration tests against real Postgres: sign-up, 401 without session, create, merge-patch
  save, HTML sanitising, invalid layout → 400, version snapshot, restore, other user → 404,
  non-UUID id → 404.
- Production mode smoke test: one process serving API and SPA; sign-up, create, patch, AI route
  returns 400 on a bad body and 401 without a session.
- Browser check: sign-up, dashboard, new CV, edit name, switch to Split template, reload — all
  persisted; preview renders.
- Seed: first run creates user and CV, second run is a no-op; signing in as the demo user lists
  "Sample CV".

### D.6 Not verified yet

- **PDF export** — Chromium not downloaded on this machine.
- **AI suggestions** — never called for real (needs credentials and costs money). Model is
  `claude-opus-5-6`, `effort: "medium"`, `max_tokens: 16000`, beta
  `server-side-fallback-2026-07-01` with `fallbacks: "default"`. Claude Opus 5.6 needs the org's
  30-day data retention; under zero data retention switch `MODEL` to `claude-opus-5-5`.
- **CI on GitHub** — the workflow has not run yet (repo not pushed).

### D.7 Gotchas found while building

- **Windows long paths:** inside a deep folder, esbuild's postinstall failed (`spawnSync … ENOENT`)
  because its exe path passed 260 characters. Keep the repo at a short path.
- **pnpm 12 blocks install scripts:** `allowBuilds: { esbuild: true }` is in
  `pnpm-workspace.yaml`. pnpm also added `minimumReleaseAgeExclude` for two very new packages.
- **Line endings:** `.gitattributes` forces LF; without it `core.autocrlf` would make Biome's
  format check fail on Windows.
- **Biome formats Markdown too:** run `pnpm format` before committing docs.
- **Hono 5** types `res.json()` as `unknown` in tests — cast with a helper (see `app.test.ts`).
- **Editing on the page:** the editor shows the CV in a shadow root (`PageCanvas`), not an iframe; the
  iframe (`PageFrame`) is only for thumbnails and the PDF preview. Things that bit:
  - A shadow root ignores `@font-face`, so the font `<link>` tags go into the document head once.
  - Typing edits the on-screen DOM and the state; the page is only redrawn from the document when
    something else changes (a "typing" flag), because a redraw drops the caret.
  - Some templates lay the side column out as `display: contents`: such a section has no box, so
    rectangles and scrolling use its children's boxes, and an outline cannot draw on it.
  - The page frame uses `overflow: clip`; `hidden` makes it a scroll container that swallows
    `scrollIntoView`.
  - Web unit tests run in Node without a DOM; the page behaviour was checked with Playwright scripts.
- **Phones (under 600px):** the editor reflows the CV to one column with CSS that lives only in the web
  app (`reflowCss.ts`), so the PDF is unaffected. A new or changed template needs a look at 390px:
  anything it sizes for paper (header bands, timelines, filled headers) may need an entry there.
- **Placed templates:** `Template.sidebar` and `header` put built-in Summary, Education and skills lists
  where the design has them (`placeSections`), whatever the saved columns. The side column is written
  before the main one, so a CV whose side column ends on page one keeps Experience in one piece in
  the PDF's text (text is stored page by page, so a longer side column still lands inside it). Reordering
  there still edits the one saved `layout`, so it can change columns in templates that follow it.
  `template-layout.test.ts` draws each placed template with long names, no photo, 18px text and other
  paper sizes and fails on overlap or overflow. Chromium drops `mask-composite` from PDFs: cut shapes
  out inside the SVG.
- **PDF text order:** what a parser reads is the order Chromium paints, not the order on screen.
  Letter spacing above `.06em` splits words; `opacity`, `order`, reversed flex rows, clipping and
  positioned boxes move text out of place; typed marks (`●`) and numbers beside a name end up in or
  glued to it. CSS `@page` margin boxes are written before the page, so page numbers are Playwright's
  `footerTemplate`. Linux Chromium also rounds letter widths, splitting letter-spaced words; `pdf.ts` turns
  font hinting off. Windows does not show this, so a local pass is not enough: CI checks Linux. Run
  `pdf-text.test.ts` after changing a template.
- **Importing our own PDFs:** an export carries the CV as an attached file, `cv-editor.json`
  (`packages/schema`). Bump `CV_FILE_VERSION` when `CvDoc` gains a field, or an older deployment drops
  it silently, and keep version 1 files readable. PDFs re-saved by another tool may lose it.
- **CSS preview:** the A4 iframe in the PDF preview uses `zoom: 0.75`, `flex: none` and
  `justify-content: safe center` so it doesn't shrink or clip on narrow screens.
- **Turbo** may call a globally installed older `pnpm.cmd`; it works, but `corepack enable`
  makes the versions match.

### D.8 Known shortcuts (`ponytail:` comments in code)

- `apps/api/src/routes/cvs.ts` — last write wins between two open tabs (add `If-Match` on `updatedAt`
  if needed).
- `apps/api/src/services/pdf.ts` — one shared Chromium; move to a queue/separate service under load.
- `apps/api/src/routes/ai.ts` — AI requests are rate limited per user; counts are held in memory.

### D.9 Next steps (suggested order)

1. Push to GitHub, let CI run, merge `feat/db-seed`.
2. Verify PDF export (install Chromium) and one real AI call with credentials.
3. Code-split the editor route (web bundle is ~895 KB; Vite warns).
4. Style controls: font choice, text/background colours (schema already supports them).
5. Section management: add/remove/rename sections, drag-and-drop between main and side.
6. More original templates.
7. Resume import from other apps: PDF/DOCX → extract text → Claude structured output → `CvDoc`.
   (PDFs exported from this app already import, without AI: see D.7.)
8. AI rate limiting and usage caps; "regenerate" and `exclude` for skill suggestions.
9. Public share link and Word export.
10. Deployment: choose a host (Fly.io / Railway / Render with the Playwright Docker image is the
    simplest) and add a deploy job to CI.
