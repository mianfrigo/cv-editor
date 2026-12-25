# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Job seekers first: one person tailoring a few CVs for applications, short editing sessions, wants a clean PDF fast. Second audience (career coaches, recruiters) managing many CVs, so the dashboard must scale beyond a handful.

## Product Purpose

Create and edit professional CVs in the browser with a live A4 preview, AI writing help (summary, improve, proofread, skills), version history with restore, and server-side PDF export. Success: user ends with a polished PDF and trusts nothing was lost.

## Positioning

Original CV editor: edits and A4 preview share one renderer, so the preview is the PDF. Changing template never wipes the user's own colours. Autosave plus snapshot history makes every edit reversible.

## Capabilities and Constraints

- Screens: sign-in, invitation setup, dashboard (list of CVs), editor (form + live A4 preview), AI suggest panel (streamed text), version history with restore, template switch (two templates today: classic, split), PDF export.
- CV model: profile, text, dated, skills sections; layout main/side; style accent/text/background/font.
- Frontend is React 19 + Vite, plain CSS in `apps/web/src/styles.css`.
- Layout is free to restructure (panels may move); function must stay.
- Never copy VisualCV's look, template names, designs, copy or assets.

## Evidence on Hand

Sample CV of a fictional person (Jordan Lee) in the seed script. No real customers, testimonials or metrics; do not invent any.

## Product Principles

- The CV on the page is the hero; chrome recedes.
- Reversible by default: autosave and history are visible, not hidden.
- AI suggests, user decides; AI output is never applied silently.
- Serious and calm: job hunting is stressful, trust over playfulness.

## Accessibility & Inclusion

Readable sizes (body >= 14px, labels >= 12px), contrast >= 4.5:1, full keyboard use of the editor. Non-designers must feel at ease.
