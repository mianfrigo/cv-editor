# Inline editing on the page: design

Status: awaiting approval. Date: 2026-12-23.

## Intent

Today a CV is edited through a form in a side panel while the page beside it is a read-only
preview. The user wants the page itself to be the editor, as in VisualCV: click any text and type,
use small controls that appear on a section or an entry, and never go looking in a form. The
reason is a feeling of directness and speed: what you change is what you see, where you see it.

## Goals

- Every piece of CV content is edited on the page: name, headline, contact lines, links, photo,
  section titles, entry titles, organisations, dates, descriptions, skill names and levels.
- Sections can be reordered (up/down), duplicated and deleted from a bar that appears on the
  section. Sections can be added from an "Add section" menu at the end of the page.
- Each dated entry (experience, education and the like) has its own actions: edit link, improve
  with AI, move up, move down, delete. Each section has "Add entry" at its top.
- "Improve with AI" appears under the text it improves and shows the same word-level diff and
  "Use this / Dismiss" choice as today. Nothing changes in the CV until the user accepts.
- All 23 templates keep working, and the edit view looks the same as the PDF would.

## Non-goals

- Changing the PDF output, the saved document format, the API, autosave, versions or undo/redo.
  They keep working through the same edit functions.
- Moving a section between the main and side columns. Up and down move it within its column.
  Dragging between columns stays on the longer-term list.
- Drag and drop. VisualCV's sorting uses buttons as well, and the current form does too.
- Changing the template picker, PDF preview dialog, style panel or version history.

## Anti-goals (a failure even if it technically works)

- The cursor jumps or text is lost while typing.
- Controls are hard to find, or cover the text being edited.
- The edit view differs from the exported PDF in a way the user would notice.
- The PDF or the thumbnails gain editing markup or lose speed.

## Constraints

- `packages/render` is imported by the API, which runs `.ts` files directly on Node 24: relative
  imports end in `.ts`, no enums or namespaces, no JSX. The new render code stays plain TypeScript.
- Stored documents are untrusted: the renderer keeps escaping everything and keeps the font and
  photo pattern checks.
- Rich text stays TipTap with the current extensions, so saved HTML keeps the same allow-list the
  server sanitizer expects.
- `pnpm lint`, `pnpm typecheck` and `pnpm test` must pass.

## Approaches

1. **Keep the iframe, edit through overlays.** The parent page reaches into the same-origin frame,
   marks fields editable and draws toolbars over it, following zoom. Smallest change to the
   renderer, but the overlays, the rich-text editor and the menus all have to cross a frame
   boundary.
2. **Show the CV in the page inside a shadow root (chosen).** Template CSS stays isolated, and
   toolbars, menus, the rich-text editor and the AI popover are ordinary page components placed
   next to the text. It matches how VisualCV works (the REA capture showed a single frame with
   editable rich text in the main page). The cost is splitting the renderer's output into CSS and
   body, rewriting the two rules that touch `html` and `body`, and checking all 23 templates.
3. **Rewrite each template as React components.** Rejected: it redoes 23 templates for no gain.

The user chose 2.

## Design

### Renderer (`packages/render`)

- `renderCv` is split so that a new function returns the parts: the CSS (variables, page size,
  base, template, page numbers), the body markup, the font links and the language. `renderCv`
  composes the same document from those parts, so PDF and thumbnails are unchanged. Existing
  render tests must still pass byte for byte.
- A new option, off by default, turns on editing markup. It adds stable markers to the output:
  the section key (already there as `data-s`), the entry id, and the field a piece of text belongs
  to (for example the profile's `fullName`, a dated entry's `title`, `org`, `start`, `end`, `html`,
  a skill's `name`). Empty fields that are normally left out (email, phone, location, an entry's
  organisation, an empty section) are rendered with a placeholder so they can be filled in. The
  placeholder text and the dashed "Add" boxes are not part of the document; they are drawn by the
  editor and never appear in the PDF.
- Selectors that target `html`, `body` and `:root` (the base rules, the page-number rules and two
  templates that paint a sidebar background) are rewritten for the shadow root: `:root` becomes
  `:host`, `html` and `body` rules apply to the host or to a wrapper that stands in for the page.

### Canvas (`apps/web`)

- A new `PageCanvas` component replaces `PageFrame` in the editor only. `PageFrame` stays for the
  template picker thumbnails and the PDF preview, which are read-only.
- It hosts the page in a shadow root and applies the same fit-to-width and zoom scaling as today.
  Web fonts cannot be declared inside a shadow root (the browser ignores `@font-face` there), so
  the font links are added once to the main document's head and shared.
- The page markup is written into the shadow root only when the structure or style changes: a
  section or entry added, removed or moved, a template, style or language change, or an undo.
  Typing edits the element that is already on screen, so the cursor never moves. The document state
  is updated from what was typed.
- Single-line and short fields are plain-text editable elements. Pasting inserts plain text,
  Enter confirms and leaves the field (except in multi-line fields), Escape leaves the field.
- Descriptions and text sections open a TipTap editor in place when clicked, with a small floating
  toolbar (bold, italic, bullet list). When it loses focus it hands the HTML back to the document
  and the markup is drawn again.
- An overlay layer sits inside the same scaled wrapper as the page, so controls are positioned in
  page coordinates and stay put when the user zooms.

### Controls

- **Section:** a dashed outline on hover and selection, and a bar above it with up, down,
  duplicate and delete. The profile cannot be deleted or duplicated, as today. First and last
  sections have the matching arrow disabled.
- **Entry:** on hover or keyboard focus, buttons at its edge: edit link (a small popover with the
  organisation address, validated the way it is now), move up, move down, delete. "Improve with AI"
  sits under the description. The AI result opens in a popover with the diff and "Use this /
  Dismiss".
- **Add entry:** a dashed box at the top of a dated or skills section. A new entry goes first (most
  recent first, as in VisualCV) and its title gets the cursor.
- **Skills:** the name is editable in place. The level is changed in a small popover with the
  existing 0 to 5 slider, opened from the skill's hover buttons, so it works the same for dots,
  bars, rings and tags. Each skill also has move up, move down and delete.
- **Profile:** every field is editable in place. Links are listed one per line with an "Add
  website" box. The photo opens the file picker on click, shows "Remove picture" on hover, and a
  profile without a photo shows an "Add photo" box when the template has room for one.
- **Add section:** a dashed button with a menu (suggested and custom presets, reused from the
  current rail) at the end of the page.
- On touch screens there is no hover, so the controls show for the section or entry the user last
  tapped.

### What goes away

- The side edit panel (`Inspector`, `SectionForm`, the panel `RichText`) and its toolbar button,
  once everything it did exists on the page. The style panel and version history panels stay.
- The section rail on the left stays as a list to jump to a section.

## Left to the builder

- Names of the data attributes, and the exact shape of the render-parts function.
- Delivering this in stages is recommended so each one can be reviewed and merged: (1) renderer
  parts plus a read-only shadow canvas in the editor with the same look as today and the checks on
  all 23 templates; (2) plain-text fields; (3) rich text; (4) section and entry controls including
  add, move and delete; (5) link, AI, skill level, photo and the add-section menu; (6) remove the
  old panel. The order can change if something turns up.
- Verification: unit tests for the renderer parts and the edit helpers, a scripted browser pass
  through every template comparing the shadow canvas with the old frame, and the usual manual
  check in the dev server.

## Calls made by the author (not yet agreed with the user)

- Up and down within a column only; no moving between main and side.
- A new entry is added at the top of its section.
- The skill level uses a slider popover rather than clicking the dots or bars.
- The left section rail stays, along with its "Add section" button.
- The profile is not duplicable or deletable, as today.
- Controls show on keyboard focus and on tap, not only on hover.
- Fonts are loaded once into the main document because shadow roots ignore `@font-face`.
