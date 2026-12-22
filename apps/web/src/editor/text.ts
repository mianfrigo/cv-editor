import type { CvDoc } from "@cv/schema";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Plain text from the AI into the HTML the rich-text fields hold: "- " lines become a list. */
export function textToHtml(text: string): string {
  return text
    .trim()
    .split(/\n\s*\n/)
    .map((block) => {
      const lines = block
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length > 0 && lines.every((l) => l.startsWith("- "))) {
        return `<ul>${lines.map((l) => `<li><p>${esc(l.slice(2))}</p></li>`).join("")}</ul>`;
      }
      return `<p>${lines.map(esc).join("<br>")}</p>`;
    })
    .join("");
}

export function htmlToText(html: string): string {
  return new DOMParser()
    .parseFromString(html.replace(/<\/(p|li)>/g, "$&\n"), "text/html")
    .body.textContent.trim();
}

/** The whole CV as plain text, as context for the AI. */
export function cvToText(doc: CvDoc): string {
  return Object.values(doc.sections)
    .map((s) => {
      switch (s.type) {
        case "profile":
          return `${s.fullName}\n${s.headline}`;
        case "text":
          return `${s.label}\n${htmlToText(s.html)}`;
        case "dated":
          return `${s.label}\n${s.items.map((i) => `${i.title}, ${i.org} (${i.start}–${i.end})\n${htmlToText(i.html)}`).join("\n")}`;
        case "skills":
          return `${s.label}\n${s.items.map((i) => i.name).join(", ")}`;
      }
      return "";
    })
    .join("\n\n");
}
