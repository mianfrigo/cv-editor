import { PHOTO_PATTERN, type Section } from "@cv/schema";
import { esc, skill, webHref } from "./markup.ts";
import type { Template } from "./templates.ts";

/**
 * The same page as `renderSection`, marked up for editing: every piece of text is a field the
 * editor can find (`data-f`), empty fields are kept so they can be filled in, and nothing links
 * anywhere. Never used for the PDF or thumbnails.
 */
const field = (name: string, placeholder: string, text: string, el = "span", cls = "") => {
  const attrs = `data-f="${name}" data-ph="${placeholder}"`;
  const open = `<${el}${cls ? ` class="${cls}"` : ""}`;
  // A block field is an inline span inside its block, so its focus outline hugs the text.
  return el === "h1" || el === "h2" || el === "div"
    ? `${open}><span ${attrs}>${esc(text)}</span></${el}>`
    : `${open} ${attrs}>${esc(text)}</${el}>`;
};

/** True when there is no text outside the tags (breaks and non-breaking spaces do not count). */
const blank = (html: string) => !/(?:^|>)[^<>]*[^\s<>]/.test(html.replaceAll("&nbsp;", " "));

const rich = (html: string) =>
  `<div class="rich" data-f="html" data-rich="1" data-ph="Describe…"${blank(html) ? ' data-blank="1"' : ""}>${html}</div>`;

const title = (label: string) => field("label", "Section title", label, "h2");

const addEntry = `<button type="button" class="add-box" data-action="add-entry">Add entry</button>`;

export function renderSectionEdit(s: Section, t: Template): string {
  switch (s.type) {
    case "profile": {
      const photo =
        s.photo && PHOTO_PATTERN.test(s.photo)
          ? `<img class="photo" data-f="photo" src="${s.photo}" alt="">`
          : `<button type="button" class="photo photo-add" data-f="photo" data-action="photo">Add photo</button>`;
      const contact = [
        ["email", field("email", "Email", s.email)],
        ["phone", field("phone", "Phone", s.phone)],
        ["location", field("location", "Location", s.location)],
        ...s.links.map((l, i) => ["link", field(`link:${i}`, "Website", l)]),
      ];
      return `<section class="profile">${photo}${field("fullName", "Name", s.fullName, "h1")}${field("headline", "Headline", s.headline, "div", "headline")}<ul class="contact">${contact.map(([kind, c]) => `<li class="c-${kind}">${c}</li>`).join("")}<li><button type="button" class="add-box" data-action="add-link">Add website</button></li></ul></section>`;
    }
    case "text":
      return `<section>${title(s.label)}${rich(s.html)}</section>`;
    case "dated":
      return `<section>${title(s.label)}${addEntry}${s.items
        .map((i) => {
          const org = webHref(i.orgUrl ?? "") ? "a" : "span";
          return `<div class="item" data-item="${esc(i.id)}"><div class="item-head">${field("title", "Role", i.title)}<span class="dates">${field("start", "From", i.start)} – ${field("end", "To", i.end)}</span></div><div class="org">${field("org", "Organisation", i.org, org)}</div>${rich(i.html)}</div>`;
        })
        .join("")}</section>`;
    case "skills":
      return `<section>${title(s.label)}${addEntry}<ul class="skills ${t.skills}">${s.items
        .map((i) =>
          skill(i, t.skills, field("name", "Skill", i.name), `<li data-item="${esc(i.id)}">`),
        )
        .join("")}</ul></section>`;
  }
}
