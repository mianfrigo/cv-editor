import type { CvDoc } from "@cv/schema";
import sanitizeHtml from "sanitize-html";

const options: sanitizeHtml.IOptions = {
  allowedTags: ["p", "br", "strong", "em", "b", "i", "u", "ul", "ol", "li", "a"],
  allowedAttributes: { a: ["href"] },
  allowedSchemes: ["http", "https", "mailto"],
};

/** Returns a copy of the doc with every rich-text field reduced to the allow-list. */
export function sanitizeDoc(doc: CvDoc): CvDoc {
  const out = structuredClone(doc);
  for (const s of Object.values(out.sections)) {
    if (s.type === "text") s.html = sanitizeHtml(s.html, options);
    if (s.type === "dated") for (const i of s.items) i.html = sanitizeHtml(i.html, options);
  }
  return out;
}
