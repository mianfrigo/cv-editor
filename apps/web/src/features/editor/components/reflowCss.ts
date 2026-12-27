/**
 * Phones: the page becomes one column at the screen's width, with type that can be read and tapped.
 * Added after the template's CSS in the editor only, never in the PDF. The template keeps its
 * colours, fonts and marks; its columns, grids and print sizes are undone here.
 */

/** Templates whose dark or tinted sidebar becomes the block behind the name. */
const HEAD: Record<string, [background: string, text: string]> = {
  split: ["color-mix(in srgb, var(--accent) 10%, var(--background))", "var(--text)"],
  meridian: ["var(--accent)", "var(--on-accent)"],
  nightfall: ["var(--secondary)", "var(--background)"],
  dune: ["var(--accent)", "var(--on-accent)"],
  lagoon: ["var(--accent)", "var(--on-accent)"],
  sapphire: ["var(--accent)", "var(--on-accent)"],
  meadow: ["var(--accent)", "var(--on-accent)"],
};

/** What one template needs on top of the shared rules. */
const EXTRA: Record<string, string> = {
  tide: ".banner::before { display: none !important; }",
  // Its band starts at a height measured on paper, which here cuts through the headline: start it mid-photo.
  sunrise:
    ".banner { background: var(--accent) !important; } .banner:has(.photo) { background: linear-gradient(var(--background) 0 72px, var(--accent) 72px) !important; }",
  garnet:
    "h2 { padding-left: 8px !important; } .side > section:not(.profile) h2 { color: var(--background) !important; }",
  pennant: ".side .profile { padding-bottom: 44px !important; }",
  // Their timelines are drawn beside a dates column that a narrow screen has no room for.
  lakeview: ".item::before, .item::after { display: none !important; }",
  ledger: ".item::before, .item::after { display: none !important; }",
  // Name and contact sit in different columns on paper: one dark block holds them here.
  charcoal:
    ".banner, .banner .profile { display: block !important; } .banner { background: var(--accent) !important; color: var(--on-accent) !important; } .banner .contact { color: inherit !important; }",
  frame: ".banner .profile { background: none !important; }",
  angle:
    ".banner, .banner .profile { display: block !important; } .banner .photo, .banner .contact { float: none !important; }",
  // Its band is drawn behind the grid, which a phone drops: the header carries the colour.
  sage: ".banner, .banner .profile { display: block !important; } .banner { background: var(--accent) !important; color: var(--on-accent) !important; } .banner .photo { position: static !important; } .banner .contact { color: inherit !important; } .banner > section:not(.profile) { padding: 0 !important; margin: 16px 0 0 !important; color: var(--on-accent) !important; } .item::before { display: none !important; }",
  // Photo, name and summary column sit in a grid on paper: one dark block holds the header here.
  arch: ".banner, .banner .profile { display: block !important; } .banner { background: var(--accent) !important; color: var(--on-accent) !important; } .banner .contact { color: inherit !important; }",
  // Its column is painted on the document, which a phone drops: the header carries the colour.
  harbour:
    ".banner { background: var(--accent) !important; } .side .dates { color: var(--secondary) !important; }",
};

const shared = `
.cv-html { background: none !important; }
.cv-body { background: var(--background) !important; font-size: 16px !important; }
.page { display: flex !important; flex-direction: column; width: 100% !important; min-height: 0 !important;
  margin: 0 !important; padding: 0 0 12px !important; border: 0 !important; background: none !important;
  zoom: 1 !important; overflow-wrap: anywhere; }
.page::before { display: none !important; }
.cols { display: flex !important; flex-direction: column; padding: 0 !important; }
.side, .main { display: block !important; width: auto !important; margin: 0 !important; padding: 0 !important;
  order: 0 !important; border: 0 !important; background: none !important; color: var(--text) !important;
  text-align: left !important; }
[data-s] { scroll-margin-top: 12px; }
section:not(.profile) { display: block !important; margin: 0 0 24px !important; padding: 0 20px !important;
  color: var(--text) !important; text-align: left !important; }
.side > section:not(.profile) { --on-accent: var(--accent); }
.side h2 { color: var(--text) !important; }
h2 { grid-column: auto !important; margin: 0 0 10px !important; padding-left: 0; font-size: 14px !important; }
section > .rich, section > .skills { padding-left: 0 !important; }

.banner { padding: 24px 20px !important; margin: 0 0 24px; }
.profile { display: block !important; margin: 0 0 24px !important; padding: 24px 20px !important; }
.banner .profile { margin: 0 !important; padding: 0 !important; }
.photo { display: block !important; width: 96px !important; height: 96px !important; margin: 0 auto 12px !important; }
.profile h1, .profile .headline { margin: 0 !important; padding: 0 !important; background: none !important; }
.profile h1 { font-size: 26px !important; }
.profile .headline { margin-top: 4px !important; font-size: 16px !important; }
.profile .contact { display: block !important; width: 100%; max-width: none !important; margin: 12px 0 0 !important;
  padding: 0 !important; justify-self: stretch !important; text-align: inherit !important;
  font-size: 15px !important; color: inherit; }
.contact li { margin: 0 0 6px !important; }
.contact li::before { content: none !important; }
.side .profile { text-align: center !important; }

.item { display: block !important; margin: 0 0 18px !important; }
.item-head { display: flex !important; flex-wrap: wrap; justify-content: flex-start !important;
  column-gap: 12px !important; row-gap: 2px !important; }
.item-head > *, .org, .item .rich { grid-column: auto !important; padding: 0 !important; text-align: left !important; }
.item-head, .item-head > *, .org, .rich { font-size: 16px !important; }
.item-head .dates { font-size: 13px !important; white-space: normal !important; }

.skills.bars, .skills.dots { display: grid !important; grid-template-columns: 1fr 1fr; gap: 12px 18px !important; }
.skills.bars li, .skills.dots li { display: block !important; margin: 0 !important; }
.skills li, .skills li * { font-size: 14px !important; }
.dots { display: block; text-align: left !important; }

.add-box, .add-box:hover { min-height: 44px; font-size: 13px !important; }
.profile .add-box { opacity: .85; }
[data-item].active { outline: 2px solid #1b7cf5; outline-offset: 6px; border-radius: 4px; }
[data-s].hover:has([data-item].active) { outline: none; }
[data-s].profile.hover { outline-offset: -5px; }
`;

export function reflowCss(template: string): string {
  const head = HEAD[template];
  const filled = head
    ? `.side .profile { background: ${head[0]} !important; color: ${head[1]} !important; }
.side .profile *:not(.photo-add) { color: inherit !important; }`
    : "";
  return `${shared}${filled}${EXTRA[template] ?? ""}`;
}
