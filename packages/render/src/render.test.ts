import { CvDoc, sampleDoc, starterDoc } from "@cv/schema";
import { expect, test } from "vitest";
import { renderCv, resolveStyle, templates, webHref } from "./index.ts";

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

const PIXEL =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=";

test("a profile photo renders in every template; a non-image string is dropped", () => {
  const doc = starterDoc();
  const profile = doc.sections.profile;
  if (profile?.type !== "profile") throw new Error("starter doc changed");
  profile.photo = PIXEL;
  for (const t of templates) {
    expect(renderCv({ ...doc, template: t.id }), t.id).toContain('<img class="photo"');
  }
  profile.photo = 'x" onerror="alert(1)';
  expect(renderCv(doc)).not.toContain("<img");
});

test("page style tokens reach the page; contact details become links", () => {
  const doc = starterDoc();
  const profile = doc.sections.profile;
  if (profile?.type !== "profile") throw new Error("starter doc changed");
  profile.email = "ada@example.com";
  profile.links = ["example.com/ada", "javascript:alert(1)"];
  doc.style = {
    headerFont: "Lora, Georgia, serif",
    secondary: "#123456",
    link: "#abcdef",
    pageNumbers: true,
  };
  const html = renderCv(doc);
  expect(html).toContain("--header-font:Lora, Georgia, serif");
  expect(html).toContain("--secondary:#123456");
  expect(html).toContain("--link:#abcdef");
  expect(html).toContain("counter(page)");
  expect(html).toContain("fonts.googleapis.com");
  expect(html).toContain('<a href="mailto:ada@example.com">');
  expect(html).toContain('<a href="https://example.com/ada">');
  expect(html).not.toContain('href="javascript');
  expect(renderCv(starterDoc())).not.toContain("counter(page)");
});

test("resolveStyle fills every token from the template when the document sets none", () => {
  const s = resolveStyle({ template: "nightfall", style: {} });
  expect(s.secondary).toBe("#1c2e39");
  expect(s.headerFont).toBe(s.font);
  expect(resolveStyle({ template: "classic", style: {} }).secondary).toMatch(/^#[0-9a-f]{6}$/);
});

test("page size sets the @page box and the layout width; A4 is the default", () => {
  const doc = starterDoc();
  expect(renderCv(doc)).toContain("@page{size:210mm 297mm;margin:0}");
  doc.style.pageSize = "letter";
  expect(renderCv(doc)).toContain("@page{size:215.9mm 279.4mm;margin:0}");
  doc.style.pageSize = "a5";
  const html = renderCv(doc);
  expect(html).toContain("@page{size:148mm 210mm;margin:0}");
  expect(html).toContain("--zoom:0.8;--sheet-h:210mm;--page-w:185mm;--page-h:262.5mm");
  expect(resolveStyle(doc).pageSize).toBe("a5");
});

test("organisation links only for web addresses, never javascript:", () => {
  const doc = starterDoc();
  doc.sections.experience = {
    type: "dated",
    label: "Experience",
    items: [
      {
        id: "a",
        title: "Dev",
        org: "Acme",
        orgUrl: "acme.com/careers",
        start: "",
        end: "",
        html: "",
      },
      {
        id: "b",
        title: "Dev",
        org: "Evil",
        orgUrl: "javascript:alert(1)",
        start: "",
        end: "",
        html: "",
      },
      { id: "c", title: "Dev", org: "", orgUrl: "acme.com", start: "", end: "", html: "" },
    ],
  };
  const html = renderCv(doc);
  expect(html).toContain('<div class="org"><a href="https://acme.com/careers">Acme</a></div>');
  expect(html).toContain('<div class="org">Evil</div>');
  expect(html).not.toContain("javascript:");
  expect(html).toContain('<div class="org"></div>');
  expect(html).toContain(".org a { color: var(--link);");
  expect(webHref("https://x.io/a")).toBe("https://x.io/a");
});

test("a font stack that could break out of the style block never reaches the HTML", () => {
  const doc = starterDoc();
  doc.style.font = "</style><iframe src=http://internal/>";
  doc.style.headerFont = "x;}</style><script>1</script>";
  doc.style.pageNumbers = true;
  const html = renderCv(doc);
  expect(html).not.toContain("<iframe");
  expect(html).not.toContain("<script");
  expect(html).toContain("--font:Georgia, serif"); // the classic template's own font
});

test("the sample CV is valid and fills every template", () => {
  const doc = sampleDoc();
  expect(CvDoc.safeParse(doc).success).toBe(true);
  for (const t of templates) {
    const html = renderCv({ ...doc, template: t.id });
    expect(html, t.id).toContain("Jordan Lee");
  }
});
