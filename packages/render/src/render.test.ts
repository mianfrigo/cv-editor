import { starterDoc } from "@cv/schema";
import { expect, test } from "vitest";
import { renderCv, templates } from "./index.ts";

test("renders sections and escapes plain text", () => {
  const doc = starterDoc();
  const profile = doc.sections.profile;
  if (profile?.type !== "profile") throw new Error("starter doc changed");
  profile.fullName = "Ada <script>";
  const html = renderCv(doc);
  expect(html).toContain("Ada &lt;script&gt;");
  expect(html).not.toContain("<script>");
  expect(html).toContain("<h2>Summary</h2>");
});

test("user style survives a template switch; template defaults fill the rest", () => {
  const doc = starterDoc();
  doc.style.accent = "#ff0000";
  doc.template = "split";
  const html = renderCv(doc);
  expect(html).toContain("--accent:#ff0000");
  expect(html).toContain("grid-template-columns");
});

test("every template renders the profile, the sections and the skills", () => {
  const doc = starterDoc();
  doc.sections.skills = {
    type: "skills",
    label: "Skills",
    items: [{ id: "a", name: "SQL", level: 4 }],
  };
  for (const t of templates) {
    const html = renderCv({ ...doc, template: t.id });
    expect(html, t.id).toContain("Your Name");
    expect(html, t.id).toContain("<h2>Summary</h2>");
    expect(html, t.id).toContain("SQL");
    // Dark accents get white text, light ones get dark text.
    expect(renderCv({ ...doc, template: t.id, style: { accent: "#ffffff" } })).toContain(
      "--on-accent:#111827",
    );
  }
});
