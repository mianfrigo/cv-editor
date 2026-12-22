# How VisualCV creates, edits and generates CVs

Investigated 2026-12-21 with REA 7.2.0. Scope: what VisualCV ships to any visitor's browser — the
public marketing site plus the app's `/signup` and `/login` pages, with no account and nothing typed into the site.
The editor code ships in the same single-page-app bundle as the login page, so it was read
statically; **no editor session was observed running**. Labels: **[O]** observed in the
shipped code or the capture, **[I]** inferred, **[?]** unknown.

## Evidence

| Item                                                                 | Value                                                                     |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Browser capture of `app.visualcv.com/signup` and `/login` (complete) | `ev_8eef42c4a1cd2397cdcf693979e33e79beaa61561ea704fc5951e05948f0d540`     |
| REA JavaScript analysis (partial, see Limits)                        | `ev_1c50355d96884265c258151dfbcf2986e3e9f9a12ed66c5c5ed0f729b268b34a`     |
| Main bundle `build/app.099f96763242efd22964.js` (5.0 MB)             | sha256 `32a3f4d1d97b9903d0a32635ae7a408f2ee86b7856322d3acf8df75223961948` |

## 1. Architecture

- **[O]** A React single-page app at `app.visualcv.com`. It uses React Router, Redux Toolkit,
  styled-components (about 1,850 `sc-` component IDs), axios, sanitize-html and Sentry.
- **[O]** The backend is a separate REST API. Hosts come from one config function keyed on the
  hostname:
  - `https://api.visualcv.com/app/` — the main API
  - `/private/` and `/public/` — other API areas
  - `auth.visualcv.com/users/auth/{google_oauth2,linkedin}` — social sign-in
  - `pdf.visualcv.com/owned/` — PDF export
  - `app.visualcv.com/word/` — Word export
  - `my.visualcv.com` — public CV pages
- **[O]** Authentication uses a JWT sent as `Authorization: Bearer`. A new token is read from each
  response's `authorization` header, so the session renews itself on every request.
- **[O]** The same code also serves the white-label "Workstory" brand and custom domains.
- **[O]** The app sits behind AWS WAF bot protection with a captcha.
- **[O]** Payments go through Recurly and Paddle.
- **[O]** Analytics: PostHog, GTM, and the Meta, Bing, Pinterest and Reddit pixels.

## 2. The CV data model

- **[O]** A CV is a single document: `{ id, theme, style, sections: { [sectionKey]: {...} }, ... }`.
- **[O]** There are three section types:
  - `text_story` — free text, such as a summary
  - `dated_story` / `dated_stories` — dated entries such as jobs (`positions`) and education
    (`degrees`), each with `title`, `organization` and a rich-text HTML `description`
  - `profile` — fixed in every template; skills appear as `strengths`
- **[O]** Each template declares which sections go in the sidebar (`sidebarSections`) and which are
  fixed (`fixedSections`).
- **[O]** Versioning: the `version_history` UI calls `GET cvs/:id/versions`, `GET cvs/:id/versions/:v`
  and `POST cvs/:id/restore {version_id}`. **[I]** The server takes a snapshot on each update.

## 3. Ways to create a CV

| Path                            | Client route                                            | Backend call                                                                                                            |
| ------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Blank CV                        | `/resumes/new`                                          | `POST cvs {cv}`                                                                                                         |
| From a sample                   | `/resumes/new/samples`                                  | `GET samples/popular`, `POST samples/search_by_query`, `POST samples/:id/import {style}`                                |
| Copy an existing CV             | `/resumes/new/copy`                                     | `POST cvs/:id/duplicate`                                                                                                |
| Import a PDF or LinkedIn export | `/onboarding/import-resume`                             | upload to `parsings`, poll `GET parsings/:id?cv_id=` until `status:"finished"`, then `POST parsings/:id/finish {cv_id}` |
| AI-written for a target role    | `/resumes/new/target-role`, `/onboarding/create-resume` | AI pipeline (section 5)                                                                                                 |

For uploads to `parsings`, the client polls in the background with an `AbortSignal`. **[?]** The
parser that runs on the server is not visible in the client.

## 4. Editing

- **[O]** The editor is click-to-edit on a live preview (UI string `click_any_section_to_edit`).
  Description fields use TinyMCE 8.1.2, a rich-text editor loaded from cdnjs.
- **[O]** Saving is optimistic: the change is applied to local state first, then sent as
  `PATCH cvs/:id {cv: {id, sections: {...whole sections map}}}`, and the server's reply replaces
  the local copy. On error the editor shows a toast.
- **[O]** Edits send the whole `sections` object; no per-field update endpoint was found.
- **[O]** Sections are reordered with native HTML5 drag and drop.
- **[O]** Other actions:
  - `cvs/:id/reset {style}` and `reset_branding` — restore template defaults
  - `toggle_pinned`
  - `assets` — uploaded images, logos and portfolio items
  - `cvs/:id/stats` — view analytics for the public page

## 5. AI features

- **[O]** One streaming endpoint serves every AI call: `POST {apiUrl}suggestions` with
  `Accept: text/event-stream` and body `{suggestion: {...params}}`. The client reads it with
  `fetch` + `ReadableStream`, adds the chunks together, and treats a known error marker as a
  failure.
- **[O]** Task values passed as `params.task`:
  - `generate_summary` — the input is a plain-text digest the client builds from the profile,
    degrees, and the two most recent jobs with HTML stripped
  - `improve_work_experience`
  - `proofread_entry`
  - `generate_education_description`
  - `suggest_achievements`, `suggest_responsibilities`, `suggest_skills` — sent with
    `{entry, exclude, target_role}`. Suggestions already shown are passed in `exclude` so they
    are not repeated.
- **[O]** In the target-role flow, every call also sends the user's `target_role` and
  `work_industry`.
- **[O]** Generating a whole resume runs in stages that the UI names "reviewing" and "writing":
  1. In parallel: improve each job description, or generate one where it is missing; generate
     education descriptions; proofread the remaining sections.
  2. `POST ai_entries {ai_entry: {..., kind: "work_history" | "education", content}}` creates
     structured entries.
  3. The results are assembled into `positions` and `degrees` sections and the CV is created
     with `createCv`.
- **[O]** The client knows the model's refusal phrasings, such as "Unable to generate" and
  "No candidate input provided", and treats them as failed generations.
- **[?]** Which model or provider the backend uses is not visible.

## 6. Templates and rendering

- **[O]** There are 39 resume templates: 36 "professional" and 3 "business" ("Classic/Contemporary/
  Executive (Next)"). Each one has a matching `_cl` cover-letter variant.
- **[O]** A template is a data object, not separate code: `{name, tier, type, fixedSections,
  sidebarSections, styles, fixedStyles}`.
  - `styles` are values the user can change: `@header-font`, `@body-font`, `@primary`,
    `@secondary`, `@link`, `@background`, `@body-font-size`, `@section-margins`,
    `@article-margins`, `@logo-url`, `@landscape`, and others.
  - `fixedStyles` stay fixed, such as `@sidebar-width`, `@competency-style` and the page margins.
- **[O]** Each value is the user's override from `cv.style`, falling back to the template default.
- **[O]** The editor preview is drawn in the browser with styled-components. Page width is 1020px,
  or 1443px in landscape. Fonts are Google Fonts.
- **[I]** The `@...` variable names suggest the server renderer uses the same values as LESS
  variables.

## 7. Output: PDF, Word, public page

- **[O]** The bundle contains no PDF library (no jsPDF, html2canvas or pdf.js), so PDFs are made on
  the server. Owned PDF: `https://pdf.visualcv.com/owned/{cvId}`, sent with the JWT. Public PDF:
  `https://pdf.visualcv.com/{cv.url}`.
- **[O]** Word export: `https://app.visualcv.com/word/{cvId}`. It is gated behind Pro
  (`reason=pro-word-feature`).
- **[O]** The public web CV is server-rendered HTML at `my.visualcv.com/{url}`. Its small
  `cv-viewer.js` script adds a portfolio lightbox (images and YouTube) and view tracking through
  `navigator.sendBeacon("/{url}/track")`.
- **[I]** The PDF is probably rendered from the same server HTML by a headless browser. The
  `@page-margin-*` values point that way, but the renderer is not visible.

## 8. Paywalls seen in the client

- **[O]** Gated features: pro templates (`reason=pro-template`), Word export, PDF download
  (`pdfDownloadAvailable`), sharing, and `free_tier` limits.
- **[O]** Paid human services: resume writing, review and accelerator, through `cv_services/*`
  questionnaires.

## 9. Observed in a signed-in session

A free-plan account, editing the user's own CV. Playwright drove the editor through REA's
bundled playwright-core and recorded VisualCV's own traffic as a HAR, with login tokens, cookies
and token-like parameters removed before saving. REA then analysed it with
`inspect-web-network-capture`: 22 records, evidence
`ev_dc24809116da26eb55eba25fcc6362f822f781e2f67f32cb54527b82fa6a2cc7`. Every change was reverted
afterwards through Version History.

**Backend.** **[O]** `api.visualcv.com/app/*` sits behind CloudFront and nginx. The `x-runtime` and
`x-request-id` response headers are typical of Rails **[I]**. Each API call sends an
`x-aws-waf-token` header.

**Endpoints REA grouped from the session:**

- `GET /app/user`, `/app/cvs`, `/app/assets`, `/app/journal_entries` — loaded when the editor opens
- `GET /app/cvs/{id}`
- `PATCH /app/cvs/{id}` (3 calls)
- `POST /app/suggestions` (`text/event-stream`)
- `GET /app/cvs/{id}/versions`

**The CV object as returned.** **[O]** Top-level fields: `id, name, url, theme, style{@...}, sections,
main_order, side_order, published, indexable, downloadable, exportable, publishable, watermarked,
views, timestamps`. The sections:

- `profile.content`: `full_name, headline, email, phone, location, thumb, websites[]`
- `summary.content.description`: HTML
- `positions.contents[]` and `degrees.contents[]`: `title, organization, organization_url,
  description (HTML), start_date, end_date`. `degrees` also has `page_break`.
- `strengths.contents[]`: `name, level (number), description`
- Extra sections of the same type get a random suffix, e.g. `strengths__s58DehwJa`, used for the
  "Languages" section
- `main_order` / `side_order` list the section keys and set where each section sits on the page

**How saves work.** There are two kinds of PATCH, which corrects section 4:

- **[O]** A text edit sends the _entire_ CV object, with all metadata and every section.
- **[O]** A template change sends only `{cv: {id, theme, style}}`.
- **[O]** Switching template **replaces the user's colours with the new template's defaults.** Our
  test switched Quartz → Summit → Quartz, and the custom colours were lost. Switching back does
  not restore them.
- **[O]** Clicking into a description with TinyMCE and leaving it triggers a save even with no
  real change: TinyMCE re-encodes characters (`ó` becomes `&oacute;`) and the whole CV is
  PATCHed.

**AI ("Improve with AI" on the Profile summary).** **[O]** It sent
`POST /app/suggestions {suggestion: {task: "generate_summary", entry: <3.8 KB plain-text digest of
the CV>}}`.

- The reply is typed `text/event-stream` but arrives as **raw text chunks, not SSE `data:`
  frames**. The client simply adds the chunks together.
- The editor then offers **Discard / Regenerate / Accept**. Discard sends no request.

**Versions.** **[O]**

- `GET /versions` returns `[{id, snapshot_at, created_at}]`.
- Opening one goes to the route `/cvs/{id}/history/{versionId}` and calls
  `GET /versions/{versionId}`, which returns a full CV object.
- Restoring asks for confirmation, then sends `POST /cvs/{id}/restore {cv: {version_id}}` and gets
  the restored CV back.
- Three PATCHes in about six minutes added **no** new version entries. **[I]** Versions are
  snapshotted at intervals, not on every save.

**PDF.** **[O]** On the free plan with a pro template (Quartz), "Download PDF" links to
`?modal=upgrade&reason=pro-template`. No request to `pdf.visualcv.com` was made, so the PDF
renderer is still unobserved.

**Not covered in the session.**

- The automated headline edit did not save; typing into that field from Playwright did not stick.
  The save mechanism is still shown by the PATCH that the TinyMCE field triggered.
- REA's own scripted browser mode (`capture-browser-scenario` in connect mode) failed with an
  unclassified error on both Edge and Chrome, while plain Playwright connected with the same
  options.
- REA's passive network capture (`inspect-web-page`) lost its connection both times it ran
  during a long, user-driven session, and saved nothing.

## Limits

- **REA's static graph is partial.** On the 5 MB bundle it hit its member-mutation limit of
  524,288 alias states and recovered no route records. The endpoint and model facts above come
  from read-only string extraction of the captured bundle, which REA's guidance recommends when
  its graph falls short.
- **No editor session was observed** (it needs an account). No request or response bodies were
  seen, so payload shapes are as written in the client and server-side behaviour is unknown.
- **Unknown:** the server PDF renderer, the resume parser, the AI model or provider, and how
  versions are stored on the server.
