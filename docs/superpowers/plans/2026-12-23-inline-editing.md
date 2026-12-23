# Inline Editing on the Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the side-panel form with editing directly on the CV page, VisualCV style: click text to type, section and entry controls on hover, add/move/delete on the page.

**Architecture:** `@cv/render` is split so one function returns the CSS and body separately (plus an opt-in edit markup with field markers and placeholders). The editor shows that output in a shadow root (`PageCanvas`) instead of an iframe. Typing changes the text already on screen and the document state, with no redraw. Structural changes redraw the shadow root. Toolbars, popovers, TipTap and the AI popover are React components over the page. The PDF, thumbnails and saved document format do not change.

**Tech Stack:** TypeScript, React 19, MUI v9, TipTap 3, Vitest (node environment, no DOM), Playwright for browser checks, Biome, pnpm via `corepack pnpm`.

**Spec:** `docs/superpowers/specs/2026-12-23-inline-editing-design.md`

## Global Constraints

- `packages/render` is imported by the API, which runs `.ts` directly on Node 24: relative imports end in `.ts`, no enums or namespaces, no JSX in `packages/render`.
- The renderer keeps escaping all user text and attribute values, and keeps `FONT_PATTERN` and `PHOTO_PATTERN` checks.
- Rich text stays TipTap with the same StarterKit configuration as `apps/web/src/editor/RichText.tsx` (no headings, blockquote, code, code block, horizontal rule, strike), so saved HTML keeps the allow-list the server sanitizer expects.
- PDF and thumbnail output (`renderCv`, `PageFrame`) get no editing markup and no behaviour change.
- Undo/redo, autosave (`diffPatch`), versions and the API are untouched: all edits go through the editor's existing `edit` / `editSection`.
- Up/down moves sections only within their own column. No drag and drop. No moving between main and side.
- Run before each commit: `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`.
- Commits: only when the user asks, on a branch off `main`, one branch per stage (A: tasks 1-4 `feat/inline-canvas`, B: tasks 5-6 `feat/inline-text`, C: tasks 7-9 `feat/inline-controls`, D: task 10 `feat/inline-cleanup`). Commit messages end with the `Co-Authored-By` trailer given in the session.

## Review Focus

Each line below has its pinning test in the task named.

1. A field the user empties keeps showing its placeholder, and a stray `<br>` left by the browser does not hide it (Task 5, browser check).
2. Pasting multi-line or formatted text into a one-line field gives one plain line, capped at the schema's 200 characters (Task 3 `cleanText` test, Task 5 browser check).
3. Undo or redo (button or Ctrl/Cmd+Z) while a field is focused redraws the page from the document and leaves no stale text (Task 5, browser check).
4. Hostile content (`<script>`, quotes in names, ids with `"`) cannot break out of text or `data-*` attributes in edit mode (Task 2 test).
5. A web font that finishes loading after the first draw reflows the page, and the toolbars follow the text instead of staying where it was (Task 7, browser check).

## Browser verification harness (used by Tasks 4 to 10)

A throwaway script outside the repo (the session scratchpad), not committed. Use Playwright from `apps/api/node_modules`. Serve the web app (`corepack pnpm --filter @cv/web dev` on a free port; if the user's dev server already answers on 5173, use it and do not stop it; stop only servers you started). Sign-in is faked: set the Supabase session in `localStorage` under `sb-<project-ref>-auth-token` (the ref is the first label of `VITE_SUPABASE_URL` in `.env`) and mock `**/auth/v1/**` and `**/api/**` with `page.route`. The CV API mock returns the `Cv` shape from `apps/web/src/api.ts` for `GET /api/cvs/:id`, echoes `PATCH`, and uses `sampleDoc()` from `@cv/schema` as the document. Never type real credentials. Open `/cvs/<id>` (see `apps/web/src/main.tsx` for the route) at a 1440x900 viewport. Each task below lists what the script must assert.

---

## Stage A: renderer parts and a read-only canvas

### Task 1: Split `renderCv` into parts

**Files:**

- Modify: `packages/render/src/index.ts`, `packages/render/src/fonts.ts`, `packages/render/src/templates.ts` (the `sideBg` helper near line 34 and the template CSS near lines 644-645)
- Test: `packages/render/src/render.test.ts`

**Interfaces:**

- Produces, from `@cv/render`:
  - `type RenderOptions = { edit?: boolean; shadow?: boolean }`
  - `type RenderParts = { lang: string; links: string; fontsHref: string | null; css: string; body: string }`
  - `renderParts(doc: CvDoc, opts?: RenderOptions): RenderParts`
  - `fontsHref(values: string[]): string | null` (in `fonts.ts`, exported from the package index; `fontLinks` is rebuilt on it)
- `renderCv(doc, title)` keeps its signature and now composes the page from `renderParts(doc)`.

- [ ] **Step 1: Write the failing tests** in `render.test.ts`:
  - `"renderParts and renderCv agree"`: for every template, `renderCv(doc)` contains `parts.css` and `parts.body` for `renderParts(doc)`.
  - `"no selector targets html, body or :root directly"`: for every template, `parts.css.replaceAll(":host,:root", "")` does not match `/(^|[\s,}])(html|body|:root)\s*[,{]/`.
  - `"the document root and body carry classes"`: `renderCv(doc)` contains `<html lang="en" class="cv-html">` and `<body class="cv-body">`.
  - `"shadow mode wraps the page and resets inheritance"`: `renderParts(doc, { shadow: true }).body` starts with `<div class="cv-html"><div class="cv-body"><div class="page">` and its `css` contains `:host{all:initial;display:block}`; without `shadow` the body starts with `<div class="page">` and the css does not contain `all:initial`.
  - `"fontsHref"`: for `FONTS[0].value` (Inter) it starts with `https://fonts.googleapis.com/css2?family=Inter`; for a system font it is `null`.
- [ ] **Step 2: Run** `corepack pnpm --filter @cv/render test`. Expected: the new tests FAIL (functions and classes missing).
- [ ] **Step 3: Implement** `renderParts` by moving the body of `renderCv` into it. Source CSS stays mode-agnostic: every `:root{…}` becomes `:host,:root{…}` (variables, page size, the `@media print` rule); `html`/`body` selectors become `.cv-html`/`.cv-body` in `index.ts` (base rules, page numbers) and in `templates.ts` (`sideBg`, and the template at ~line 644); no other selector changes. `renderCv` writes `<html lang class="cv-html"><head>…</head><body class="cv-body">` plus `parts.body`. With `shadow: true`, `css` gets `:host{all:initial;display:block}` prepended and `body` is wrapped in `<div class="cv-html"><div class="cv-body">…</div></div>`.
- [ ] **Step 4: Run** `corepack pnpm --filter @cv/render test`. Expected: all pass, including the existing render tests unchanged.
- [ ] **Step 5: Commit** `refactor(render): return CSS and body separately from renderCv` (see Global Constraints on commits).

### Task 2: Edit markup in the renderer

**Files:**

- Modify: `packages/render/src/index.ts`
- Test: `packages/render/src/render.test.ts`

**Interfaces:**

- Consumes: `renderParts(doc, { edit: true })` from Task 1.
- Produces: markers the canvas relies on, in `parts.body` when `edit: true` (never otherwise):
  - `data-s="<section key>"` on every section (already exists), `data-item="<id>"` on dated `.item` blocks and skill `<li>`.
  - `data-f="<field>"` on the element that holds a field's text. Fields: profile `fullName`, `headline`, `email`, `phone`, `location`, `link:<index>`, `photo` (on the `<img>`); any section `label` (on its `<h2>`); text section `html`; dated item `title`, `org`, `start`, `end`, `html`; skill `name`.
  - `data-ph="<placeholder>"` on text fields, used by the editor CSS when empty. Placeholders: Name, Headline, Email, Phone, Location, Website, Section title, Role, Organisation, From, To, Skill.
  - Rich blocks (`.rich`) carry `data-f="html"`, `data-rich="1"`, `data-ph="Describe…"` and `data-blank="1"` when the HTML has no text.
  - Buttons `<button type="button" class="add-box" data-action="add-entry">Add entry</button>` right after the `<h2>` of dated and skills sections, and `<button type="button" class="add-box" data-action="add-link">Add website</button>` after the profile's contact list.

- [ ] **Step 1: Write the failing tests** (names and assertions):
  - `"normal output has no editing markup"`: `renderCv(sampleDoc())` contains none of `data-f`, `data-ph`, `data-item`, `data-action`, `add-box`.
  - `"edit output marks every profile field, even empty ones"`: for `starterDoc()` the body contains `<span data-f="phone" data-ph="Phone"></span>` and `data-f="email"`, `data-f="location"`, and no `mailto:`.
  - `"empty dated and skills sections stay visible with an add box"`: in edit mode the starter's empty `experience` section matches `/data-s="experience"[^>]*><h2 data-f="label" data-ph="Section title">Experience<\/h2><button[^>]*data-action="add-entry"/`; in normal mode the text "Experience" is absent (current behaviour).
  - `"dates are two fields"`: an item with start `2019`, end `2022` renders `<span class="dates"><span data-f="start" data-ph="From">2019</span> – <span data-f="end" data-ph="To">2022</span></span>`.
  - `"organisation keeps its link look without an href"`: with `orgUrl` set, the output has `<a data-f="org" data-ph="Organisation">Acme</a>` and no `href=` in that item; without `orgUrl` it is a `<span data-f="org" …>`.
  - `"skills keep their structure"`: for each of `dots`, `bars`, `rings`, `tags` templates, each skill `<li>` has `data-item` and the name sits in an element with `data-f="name"`; for `dots`, `bars` and `rings` that element stays where the name was before (first child for dots/bars, last child for rings).
  - `"blank rich text is flagged"`: an item with `html: "<p></p>"` has `data-blank="1"`; with real text it does not.
  - `"hostile content stays inert"` (Review Focus 4): full name `"><img src=x onerror=alert(1)>`, an item id `a"b`, a link `javascript:alert(1)`: the body contains no raw `<img src=x`, contains `data-item="a&quot;b"`, and the link is rendered as plain text with no `href`.
- [ ] **Step 2: Run** `corepack pnpm --filter @cv/render test`. Expected: new tests FAIL.
- [ ] **Step 3: Implement** by passing the `edit` flag from `renderParts` into `renderSection`, `skill` and the contact/org helpers. In edit mode: emit the markup above, never emit `href`, always render email/phone/location/org/dates/label elements even when empty, render empty dated/skills sections, escape every interpolated value with the existing `esc`. Normal mode output must not change.
- [ ] **Step 4: Run** `corepack pnpm --filter @cv/render test`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(render): editing markup behind an option`.

### Task 3: Pure edit helpers

**Files:**

- Create: `apps/web/src/editor/fields.ts`, `apps/web/src/editor/structure.ts`
- Test: `apps/web/src/editor/fields.test.ts`, `apps/web/src/editor/structure.test.ts`
- Modify: delete the `moveItem` test file `reorder.test.ts` after moving its test into `structure.test.ts` (the function moves; `Reorder.tsx` itself stays until Task 10 and re-exports nothing, so update `SectionForm.tsx`'s import to `./structure.ts`).

**Interfaces:**

- Produces (`fields.ts`):
  - `type FieldRef = { section: string; item?: string; field: string }`
  - `readField(doc: CvDoc, ref: FieldRef): string | undefined`
  - `writeField(doc: CvDoc, ref: FieldRef, value: string): boolean` (mutates; `false` and no change when the ref does not resolve)
  - `cleanText(raw: string, max?: number): string` (default `max` 200)
  - `pruneLinks(doc: CvDoc, section: string): void`
- Produces (`structure.ts`):
  - `moveItem<T>(list: T[], from: number, to: number): void` (unchanged behaviour)
  - `moveSection(layout: CvDoc["layout"], key: string, dir: -1 | 1): boolean`
  - `moveEntry(doc: CvDoc, section: string, item: string, dir: -1 | 1): boolean`
  - `removeEntry(doc: CvDoc, section: string, item: string): boolean`
  - `addEntry(doc: CvDoc, section: string, id: string): boolean` (a blank entry at index 0 of a dated section, or a skill with level 3 at index 0; `false` at the schema limits of 50 and 100 entries)
  - `setSkillLevel(doc: CvDoc, section: string, item: string, level: number): boolean` (rounds and clamps to 0..5)
  - `addLink(doc: CvDoc, section: string): number` (appends `""`, returns its index, or `-1` at the limit of 10)

- [ ] **Step 1: Write the failing tests:**
  - `readField/writeField`: round-trip every field listed in Task 2 for a profile, a text section, a dated item and a skill; `link:1` on a one-link profile pads with `""` up to that index; `link:10` returns `false`; an unknown section, item or field returns `false` and leaves `structuredClone` equality with the input.
  - `cleanText` (Review Focus 2): `"a\r\nb\tc d"` becomes `"a b c d"`; a 300-character string is cut to 200; a string with trailing space keeps it.
  - `pruneLinks`: `["a","","b",""]` becomes `["a","b"]`.
  - `moveSection`: moving the first main section up returns `false`; down swaps it with the next in `main`; a key in `side` only moves within `side`; an unknown key returns `false`.
  - `moveEntry`, `removeEntry`: end-of-list move returns `false`; removing the last entry leaves an empty list; unknown ids return `false`.
  - `addEntry`: new dated entry is first and has `title/org/start/end/html` empty strings; a skill entry has level 3; both get the given id; a section at its limit returns `false`.
  - `setSkillLevel`: `7` becomes 5, `-2` becomes 0, `2.6` becomes 3.
  - `moveItem`: the existing assertions from `reorder.test.ts`.
- [ ] **Step 2: Run** `corepack pnpm --filter @cv/web test`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** both modules as plain TypeScript with no DOM or React imports.
- [ ] **Step 4: Run** `corepack pnpm --filter @cv/web test` and `corepack pnpm typecheck`. Expected: pass.
- [ ] **Step 5: Commit** `feat(editor): pure helpers for field and structure edits`.

### Task 4: Read-only shadow canvas in the editor

**Files:**

- Create: `apps/web/src/editor/PageCanvas.tsx`, `apps/web/src/editor/canvasCss.ts`
- Modify: `apps/web/src/editor/Editor.tsx` (the `PageFrame` use near line 581 and the `preview` memo near lines 230-238)

**Interfaces:**

- Consumes: `renderParts`, `RenderParts` from Task 1; `pagePx`, `PageSize` from `../ui.tsx` / `@cv/schema`.
- Produces:
  - `canvasCss.ts`: `export const canvasCss: string` (edit-view CSS added to the shadow root: the section outline `[data-s].selected`, placeholder rule `[data-ph]:empty::before{content:attr(data-ph);opacity:.4}` and `[data-blank]::before`, add-box styling, hover outline; `.add-box{display:none}` for now, removed in Task 8).
  - `PageCanvas(props: { parts: RenderParts; size?: PageSize; zoom?: number; onFit?: (scale: number) => void; selected?: string }): JSX.Element`. Keeps the same fit-to-width and zoom behaviour and the same outer box (white paper, rounded corners, shadow) as `PageFrame`.

- [ ] **Step 1: Implement** `PageCanvas`: a host `div` of width `pagePx(size).w` scaled with `transform: scale()` and origin `0 0`, inside the same sized wrapper `PageFrame` uses; `attachShadow({ mode: "open" })` once; write `<style>${parts.css}${canvasCss}</style>${parts.body}` into the shadow root when `parts` changes (full rewrite for now); keep the wrapper height equal to the host's content height via `ResizeObserver` and scale it; add `<link rel="stylesheet" href={parts.fontsHref}>` once to `document.head` (shadow roots ignore `@font-face`); mark the element with `data-s={selected}` with class `selected` after each write.
- [ ] **Step 2: Wire it** in `Editor.tsx`: `useMemo(() => renderParts(state.doc, { shadow: true }), [state.doc])` replaces `preview`; `PageFrame` is no longer used in `Editor.tsx`. The old outline style injection goes (the canvas draws it).
- [ ] **Step 3: Verify** `corepack pnpm typecheck` and `corepack pnpm --filter @cv/web build` pass.
- [ ] **Step 4: Browser check (parity)**, harness: for each of the 23 templates with `sampleDoc()` in three variants (default, `pageNumbers: true`, a dark accent `#0c2038`): screenshot the canvas page at zoom 1 and, in a plain page, `renderCv(doc)` loaded in a same-size iframe; diff the PNGs in-page with canvas `getImageData`. Pass: heights within 2 px and at most 0.5 % of pixels differ for every template and variant. Also assert: the font `<link>` is in `document.head`, changing the font in the style panel redraws with the new font, the selected section keeps its dashed outline when picked in the rail, zoom steps and "fit" still scale the page.
- [ ] **Step 5: Run** lint, typecheck and tests, then **commit** `feat(editor): show the CV in a shadow root instead of an iframe`.

---

## Stage B: typing on the page

### Task 5: Plain-text fields

**Files:**

- Modify: `apps/web/src/editor/PageCanvas.tsx`, `apps/web/src/editor/Editor.tsx`

**Interfaces:**

- Consumes: edit markup (Task 2), `writeField`, `cleanText`, `pruneLinks`, `FieldRef` (Task 3).
- Produces: new `PageCanvas` props `onField(ref: FieldRef, value: string): void`, `onFieldBlur(ref: FieldRef): void`, `onUndo(): void`, `onRedo(): void`, `focusRequest?: FieldRef`. The editor now renders `renderParts(state.doc, { edit: true, shadow: true })`.

- [ ] **Step 1: Implement** in `PageCanvas`, by event delegation on the shadow root:
  - After each write, every `[data-f]` that is not `data-rich` and not `photo` gets `contenteditable="plaintext-only"`, `role="textbox"` and an `aria-label` from its placeholder.
  - `input` on such a field: `onField(ref, cleanText(el.textContent ?? ""))`; if the text is empty call `el.replaceChildren()` (Review Focus 1). Mark "typing".
  - `keydown`: Enter in any one-line field blurs it; Escape blurs; Ctrl/Cmd+Z, Ctrl/Cmd+Y and Ctrl/Cmd+Shift+Z call `onUndo`/`onRedo` with `preventDefault` and clear "typing".
  - `paste`: `preventDefault`, then insert `cleanText(clipboardText)` as plain text at the caret.
  - `focusout`: clear "typing"; call `onFieldBlur(ref)`.
  - Redraw rule: when `parts` changes and "typing" is set, do not rewrite the shadow root (the DOM already shows the text); record the new `parts.body` as written. Any other change rewrites it, keeping the host's previous height as `min-height` during the write so the scroll position does not jump.
  - `focusRequest`: after a rewrite, focus the matching element once with the caret at the end.
  - A `ref` is built from the closest `[data-s]` (section), `[data-item]` (item) and the element's `data-f`; `link:<i>` fields keep the `link:` prefix.
- [ ] **Step 2: Wire** in `Editor.tsx`: `onField` → `edit((d) => { writeField(d, ref, value); })`; `onFieldBlur` → for `link:*` fields `edit((d) => pruneLinks(d, ref.section))`; `onUndo`/`onRedo` → existing `undo`/`redo`. The old side form still works and edits the same state.
- [ ] **Step 3: Browser check**, harness (Review Focus 1, 2, 3): click the name, select all, type "Ada Lovelace", assert the field text, the heading in the rail/avatar initials and the autosave `PATCH` body contain it and the caret did not move (type 20 characters one by one and read them back in order); clear the headline and assert the placeholder `::before` content shows; paste `"line one\nline two"` into the headline and assert one line `line one line two`; type in a skill name, press Ctrl+Z and assert the old text returns and no stale text remains; click Undo in the toolbar while a field is focused with the same result; Tab moves from the name to the headline.
- [ ] **Step 4: Run** lint, typecheck, tests; **commit** `feat(editor): type directly on the page for plain fields`.

### Task 6: Rich text in place

**Files:**

- Create: `apps/web/src/editor/richExtensions.ts`, `apps/web/src/editor/InlineRich.tsx`
- Modify: `apps/web/src/editor/RichText.tsx` (import the shared extensions), `apps/web/src/editor/PageCanvas.tsx`

**Interfaces:**

- Produces: `richExtensions` (the exact `StarterKit.configure({...})` array now at the top of `RichText.tsx`); `InlineRich(props: { host: HTMLElement; value: string; label: string; onChange(html: string): void; onClose(): void }): JSX.Element` which portals a TipTap editor into `host` and renders a floating toolbar (bold, italic, bullet list) above it in the document. New `PageCanvas` prop `onRich(ref: FieldRef, html: string): void`.

- [ ] **Step 1: Implement** `InlineRich` with `useEditor({ extensions: richExtensions, content: value, autofocus: "end" })`, `onUpdate` → `onChange(editor.getHTML())`; clear `host`'s children before mounting; toolbar buttons use `onMouseDown={(e) => e.preventDefault()}` so the editor keeps focus; closing (focus leaves both editor and toolbar) calls `onClose`.
- [ ] **Step 2: In `PageCanvas`**, a click or focus inside a `[data-rich]` block activates it (state `{ ref, host }`), sets "typing" while active, renders `InlineRich` for it, and on close clears "typing" so the page redraws from the document. Only one block is active at a time.
- [ ] **Step 3: Wire** in `Editor.tsx`: `onRich(ref, html)` → `edit((d) => { writeField(d, ref, html); })`.
- [ ] **Step 4: Browser check**, harness: click an experience description, type a new line, press Ctrl+B and type, toggle a bullet list; assert the `PATCH` body's `html` contains `<strong>` and `<ul><li>` and equals what the old form shows for the same entry; click outside and assert the page redraws with the same text; edit a Summary text section the same way. If ProseMirror cannot keep a text selection inside the shadow root in Chrome, stop and report; do not change the design silently.
- [ ] **Step 5: Run** lint, typecheck, tests; **commit** `feat(editor): edit descriptions in place with TipTap`.

---

## Stage C: controls

### Task 7: Section bar, hover state and "Add section"

**Files:**

- Create: `apps/web/src/editor/Controls.tsx`, `apps/web/src/editor/AddSectionMenu.tsx`
- Modify: `apps/web/src/editor/PageCanvas.tsx`, `apps/web/src/editor/Editor.tsx`, `apps/web/src/editor/SectionRail.tsx`

**Interfaces:**

- Produces:
  - `AddSectionMenu(props: { anchor: HTMLElement | null; onClose(): void; onAdd(preset: Preset): void })` and the `Preset` type and preset lists moved out of `SectionRail.tsx` (the rail imports them; its "Add section" button keeps working).
  - `PageCanvas` props `onHover(target: { section: string; item?: string } | undefined): void` and `onSelect(section: string): void`, plus a ref handle `rectOf(target): DOMRect | undefined` (the target's rectangle in the canvas wrapper's coordinates, after scaling).
  - `type Target = { section: string; item?: string }`
  - `Controls(props: { target: Target | undefined; rectOf(t: Target): DOMRect | undefined; section: Section | undefined; isFirst: boolean; isLast: boolean; on: { moveSection(key: string, dir: -1 | 1): void; duplicateSection(key: string): void; deleteSection(key: string): void } })` renders the section bar above the target section: up, down, duplicate, delete; the profile has no duplicate or delete; arrows are disabled at the column ends. Task 8 adds the entry bar to it.
- `Editor.tsx`: `duplicateSection` and `deleteSection` take a `key` argument instead of using `selectedKey`; the "Duplicate section"/"Delete section" buttons above the page are removed.

- [ ] **Step 1: Implement** hover tracking in `PageCanvas` (`pointermove`/`focusin` on the shadow root find the closest `[data-s]` and `[data-item]`; a tap sets the target on touch, since there is no hover) and the overlay layer as a sibling of the scaled box inside one `position: relative` container. Keep the last target while the pointer is over the bar itself. Recompute positions on `ResizeObserver` of the host and on `document.fonts` `loadingdone` (Review Focus 5). Rail selection scrolls the section into view.
- [ ] **Step 2: Implement** the "Add section" dashed button with the menu below the page (a normal MUI button in `Editor.tsx`); a newly added section is selected and scrolled into view.
- [ ] **Step 3: Wire** move/duplicate/delete in `Editor.tsx` with `moveSection(d.layout, key, dir)`; deleting keeps the existing "select the neighbour" behaviour.
- [ ] **Step 4: Browser check**, harness: hover Experience and see the bar; click down and assert it swaps with the next section in the preview and in the rail and the `PATCH` has the new `layout.main` order; up on the first section is disabled; duplicate adds "(copy)" with fresh entry ids; delete removes it; the profile bar has only arrows; add a section from the page menu; undo reverses each step; zoom to 50 % and 150 % and assert the bar stays attached to the section (rect within 2 px of the section's rect); switch the font to one not loaded yet and assert the bar follows the section after the font loads; emulate touch (`hasTouch`), tap a section and see its bar.
- [ ] **Step 5: Run** lint, typecheck, tests; **commit** `feat(editor): section controls and add-section menu on the page`.

### Task 8: Entry controls, add boxes, links, skills, photo

**Files:**

- Create: `apps/web/src/editor/Popovers.tsx`
- Modify: `apps/web/src/editor/Controls.tsx`, `apps/web/src/editor/PageCanvas.tsx`, `apps/web/src/editor/canvasCss.ts`, `apps/web/src/editor/Editor.tsx`

**Interfaces:**

- Consumes: `addEntry`, `moveEntry`, `removeEntry`, `setSkillLevel`, `addLink`, `writeField` (Task 3), `webHref` from `@cv/render`, `photoFromFile` from `./photo.ts`.
- Produces: `PageCanvas` prop `onAction(action: { type: "add-entry" | "add-link"; section: string }): void` (from clicks on `[data-action]`); `Popovers.tsx` exports `LinkPopover(props: { anchor: HTMLElement | null; value: string; onChange(v: string): void; onClose(): void })` (a text field, error text "Enter a web address, like example.com" when `value` is set and `webHref(value)` is null) and `LevelPopover(props: { anchor: HTMLElement | null; value: number; onChange(v: number): void; onClose(): void })` (a 0-5 slider with marks); `Controls` gains the entry bar.

- [ ] **Step 1: Implement** the entry bar, shown at the edge of the hovered `[data-item]`: dated items get link, up, down, delete; skills get level, up, down, delete. First and last items have the matching arrow disabled. Remove `.add-box{display:none}` from `canvasCss.ts` and style the add boxes dashed with a plus, full width.
- [ ] **Step 2: Wire** in `Editor.tsx`: `add-entry` → `addEntry(d, section, newId())` then `focusRequest` on the new entry's `title` (dated) or `name` (skills); `add-link` → `addLink` then `focusRequest` on `link:<index>`; link popover writes `orgUrl`; level popover calls `setSkillLevel`; the bar actions call `moveEntry`/`removeEntry`.
- [ ] **Step 3: Photo.** The profile's section bar gets "Add photo" (or "Replace photo" and "Remove picture" when one exists), opening a hidden file input handled by `photoFromFile`; errors show in the existing snackbar style. Clicking the photo itself opens the picker; hovering it shows "Remove picture". There is no empty-photo placeholder on the page (it would shift the layout away from the PDF).
- [ ] **Step 4: Browser check**, harness: add an entry to Experience and assert it is first with the cursor in its title; type role, organisation, dates; open the link popover, type `example.com` and assert the `orgUrl` in the `PATCH`, type `not a link` and assert the error text; move an entry up and down and delete one; change a skill's level with the popover in a `dots` template and a `bars` template and a `tags` template; add a website and type it, clear it and blur and assert it is removed from `links`; upload a small JPEG fixture as photo and assert `photo` starts with `data:image/jpeg;base64,`, then remove it. Undo after each action restores the previous state.
- [ ] **Step 5: Run** lint, typecheck, tests; **commit** `feat(editor): entry controls, add boxes, links, skill levels and photo on the page`.

### Task 9: "Improve with AI" on the page

**Files:**

- Create: `apps/web/src/editor/AiPopover.tsx`
- Modify: `apps/web/src/editor/AiAssist.tsx`, `apps/web/src/editor/Controls.tsx`, `apps/web/src/editor/Editor.tsx`

**Interfaces:**

- Produces: `AiAssist` gets an optional prop `autoRun?: AiTask` that runs that task once on mount. `AiPopover(props: { anchor: HTMLElement | null; kind: "entry" | "text" | "skills"; section: string; item?: string; doc: CvDoc; language: string; edit(fn: (d: CvDoc) => void): void; onClose(): void })` wraps `AiAssist` in a MUI `Popover` and uses the same `input` and `onInsert` logic that `SectionForm.tsx` has today (entry: task `improve`, text of the entry or its title, context `cvToText(doc)`, insert replaces the entry's `html` with `textToHtml(text)`; text section: tasks `summary`, `improve`, `proofread`; skills section: task `skills`, insert adds names not already present at level 3).
- The "Improve with AI" button (sparkle icon, as in the screenshots) is drawn by `Controls` under each rich block of a dated entry (autoRun `improve`) and under a text section (no autoRun, shows the chips), and "Suggest skills" under a skills section.

- [ ] **Step 1: Implement** the button placement from the rich block's rect and the popover.
- [ ] **Step 2: Browser check**, harness with `**/api/ai**` mocked to stream a short text: clicking "Improve with AI" under an entry opens the popover, streams, shows the diff; "Use this" replaces the entry's text and the page shows it; "Dismiss" changes nothing; a failed stream shows the error with Retry; the text-section button offers Write, Improve and Proofread.
- [ ] **Step 3: Run** lint, typecheck, tests; **commit** `feat(editor): improve with AI from the page`.

---

## Stage D: cleanup

### Task 10: Remove the side form and update the docs

**Files:**

- Delete: `apps/web/src/editor/Inspector.tsx`, `apps/web/src/editor/SectionForm.tsx`, `apps/web/src/editor/RichText.tsx`, `apps/web/src/editor/Reorder.tsx`
- Modify: `apps/web/src/editor/Editor.tsx`, `apps/web/src/editor/richExtensions.ts` (stays), `docs/ARCHITECTURE.md` (the preview row on line 15 and the diagram on line 53), `docs/REA-REPORT.md` (the file list near lines 418-419)

- [ ] **Step 1: Remove** the edit panel: the `"edit"` value of `panel`, its toolbar button, the `Inspector` render and the `canEditSection` leftovers; the right column exists only for the style and history panels, and the default `panel` is `null`. Delete the four files after confirming nothing imports them (`grep` for each name).
- [ ] **Step 2: Update the docs** to say the editor shows the CV in a shadow root, editing happens on the page, and `PageFrame` (iframe) is only for thumbnails and the PDF preview.
- [ ] **Step 3: Full verification:** `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, `corepack pnpm --filter @cv/web build`. Rerun the parity check from Task 4 and the checks from Tasks 5 to 9 once more in one pass; also a keyboard pass (Tab through the page, buttons reachable and labelled) and a narrow-viewport pass (390 px wide, touch).
- [ ] **Step 4: Commit** `refactor(editor): remove the side form now that editing is on the page`.

---

## Self-review notes

- Spec coverage: renderer parts (T1), edit markup and placeholders (T2), shadow canvas, fonts in the document head, redraw-only-on-structure (T4, T5), plain-text fields and paste/Enter/Escape (T5), TipTap in place (T6), section bar, add section, touch and keyboard focus (T7), entry actions, add entry first, links popover, skill levels, add website, photo (T8), AI popover with diff (T9), removal of the panel and docs (T10). Non-goals (PDF, API, cross-column moves, drag and drop) appear only as constraints.
- Names used across tasks: `FieldRef`, `renderParts`, `RenderParts`, `PageCanvas` props (`onField`, `onFieldBlur`, `onUndo`, `onRedo`, `focusRequest`, `onRich`, `onHover`, `onSelect`, `onAction`), `Controls`, `AddSectionMenu`, `LinkPopover`, `LevelPopover`, `AiPopover`.
- Web unit tests run in Node without a DOM, so DOM behaviour is covered by the browser checks and logic is kept in `fields.ts` and `structure.ts`.
