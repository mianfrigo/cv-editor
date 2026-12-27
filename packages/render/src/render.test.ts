import { CvDoc, sampleDoc, starterDoc } from "@cv/schema";
import { expect, test } from "vitest";
import {
  FONTS,
  fontsHref,
  getTemplate,
  pageFooter,
  placeSections,
  renderCv,
  renderParts,
  resolveStyle,
  type Template,
  templates,
  webHref,
} from "./index.ts";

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
  // The number is drawn by the printer's footer: a CSS margin box would be read before the name.
  expect(html).toContain("@page { margin: 0 0 10mm; }");
  expect(pageFooter(doc)).toContain('class="pageNumber"');
  expect(pageFooter(doc)).toContain("color:#123456");
  expect(html).toContain("fonts.googleapis.com");
  expect(html).toContain('<a href="mailto:ada@example.com">');
  expect(html).toContain('<a href="https://example.com/ada">');
  expect(html).not.toContain('href="javascript');
  expect(pageFooter(starterDoc())).toBeUndefined();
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

test("renderParts and renderCv agree", () => {
  const doc = sampleDoc();
  for (const t of templates) {
    const d = { ...doc, template: t.id };
    const parts = renderParts(d);
    const html = renderCv(d);
    expect(html, t.id).toContain(parts.css);
    expect(html, t.id).toContain(parts.body);
  }
});

test("no selector targets html, body or :root directly", () => {
  for (const t of templates) {
    const css = renderParts({ ...sampleDoc(), template: t.id, style: { pageNumbers: true } }).css;
    expect(css.replaceAll(":host,:root", ""), t.id).not.toMatch(
      /(^|[\s,}])(html|body|:root)\s*[,{]/,
    );
  }
});

test("the document root and body carry classes", () => {
  const html = renderCv(starterDoc());
  expect(html).toContain('<html lang="en" class="cv-html">');
  expect(html).toContain('<body class="cv-body">');
});

test("shadow mode wraps the page and resets inheritance", () => {
  const doc = starterDoc();
  const shadow = renderParts(doc, { shadow: true });
  expect(
    shadow.body.startsWith('<div class="cv-html"><div class="cv-body"><div class="page">'),
  ).toBe(true);
  expect(shadow.css).toContain(":host{all:initial;display:flow-root}");
  // Page margins must stay inside the boxes that paint the background, as they do in a real document.
  expect(shadow.css).toContain(".cv-html,.cv-body{display:flow-root}");
  const plain = renderParts(doc);
  expect(plain.body.startsWith('<div class="page">')).toBe(true);
  expect(plain.css).not.toContain("all:initial");
});

test("fontsHref gives the Google Fonts address, or null for system fonts", () => {
  const inter = FONTS[0]?.value ?? "";
  expect(fontsHref([inter])).toMatch(/^https:\/\/fonts\.googleapis\.com\/css2\?family=Inter/);
  expect(fontsHref(["Arial, Helvetica, sans-serif"])).toBeNull();
});

const edit = (doc: CvDoc) => renderParts(doc, { edit: true, shadow: true }).body;

test("normal output has no editing markup", () => {
  const html = renderCv(sampleDoc());
  for (const mark of ["data-f", "data-ph", "data-item", "data-action", "add-box"]) {
    expect(html).not.toContain(mark);
  }
});

test("edit output marks every profile field, even empty ones", () => {
  const body = edit(starterDoc());
  expect(body).toContain('<span data-f="phone" data-ph="Phone"></span>');
  expect(body).toContain('data-f="email"');
  expect(body).toContain('data-f="location"');
  expect(body).toContain('<h1><span data-f="fullName" data-ph="Name">Your Name</span></h1>');
  expect(body).not.toContain("mailto:");
});

test("profile links are fields and there is an add box for another one", () => {
  const doc = starterDoc();
  const profile = doc.sections.profile;
  if (profile?.type !== "profile") throw new Error("starter doc changed");
  profile.links = ["example.com/ada", "javascript:alert(1)"];
  const body = edit(doc);
  expect(body).toContain('<span data-f="link:0" data-ph="Website">example.com/ada</span>');
  expect(body).toContain('<span data-f="link:1" data-ph="Website">javascript:alert(1)</span>');
  expect(body).toContain('data-action="add-link">Add website</button>');
  // Inside the contact list, so templates that lay the profile out in a grid keep it with the contacts.
  expect(body).toMatch(
    /<li><button type="button" class="add-box" data-action="add-link">Add website<\/button><\/li><\/ul>/,
  );
  expect(body).not.toContain("href=");
});

test("empty dated and skills sections stay visible with an add box", () => {
  const doc = starterDoc();
  expect(edit(doc)).toMatch(
    /data-s="experience"[^>]*><h2><span data-f="label" data-ph="Section title">Experience<\/span><\/h2><button[^>]*data-action="add-entry"/,
  );
  expect(edit(doc)).toMatch(
    /data-s="skills"[^>]*><h2><span data-f="label" data-ph="Section title">Skills<\/span><\/h2><button[^>]*data-action="add-entry"/,
  );
  expect(renderCv(doc)).not.toContain("Experience");
});

test("dates are two fields", () => {
  const doc = starterDoc();
  doc.sections.experience = {
    type: "dated",
    label: "Experience",
    items: [{ id: "a", title: "Dev", org: "", start: "2019", end: "2022", html: "" }],
  };
  expect(edit(doc)).toContain(
    '<span class="dates"><span data-f="start" data-ph="From">2019</span> – <span data-f="end" data-ph="To">2022</span></span>',
  );
});

test("the organisation keeps its link look without an href", () => {
  const doc = starterDoc();
  const item = { id: "a", title: "Dev", org: "Acme", start: "", end: "", html: "" };
  doc.sections.experience = {
    type: "dated",
    label: "Experience",
    items: [
      { ...item, orgUrl: "acme.com" },
      { ...item, id: "b" },
    ],
  };
  const body = edit(doc);
  expect(body).toContain('<a data-f="org" data-ph="Organisation">Acme</a>');
  expect(body).toContain('<span data-f="org" data-ph="Organisation">Acme</span>');
  expect(body).not.toContain("href=");
});

test("skills keep their structure in every drawing mode", () => {
  const doc = starterDoc();
  doc.sections.skills = {
    type: "skills",
    label: "Skills",
    items: [{ id: "a", name: "SQL", level: 4 }],
  };
  const name = '<span data-f="name" data-ph="Skill">SQL</span>';
  const byMode = (mode: string) => templates.find((t) => t.skills === mode)?.id ?? "";
  expect(edit({ ...doc, template: byMode("dots") })).toContain(
    `<li data-item="a">${name}<span class="dots"`,
  );
  expect(edit({ ...doc, template: byMode("bars") })).toContain(
    `<li data-item="a">${name}<span class="bar"`,
  );
  expect(edit({ ...doc, template: byMode("rings") })).toContain(
    `<li data-item="a"><span class="ring" role="img" aria-label="4 of 5"><svg viewBox="0 0 8 12" aria-hidden="true"><path d="`,
  );
  expect(edit({ ...doc, template: byMode("tags") })).toContain(`<li data-item="a">${name}</li>`);
});

// Typed ●○ characters end up in the PDF's text, around the skill names.
test("skill dots are drawn, not typed", () => {
  const doc = sampleDoc();
  doc.sections.skills = {
    type: "skills",
    label: "Skills",
    items: [{ id: "a", name: "SQL", level: 4 }],
  };
  const html = renderCv({ ...doc, template: "classic" });
  expect(html).toContain(
    `<span class="dots" role="img" aria-label="4 of 5">${'<i class="on"></i>'.repeat(4)}<i></i></span>`,
  );
  expect(html).not.toMatch(/[●○]/);
});

test("blank rich text is flagged", () => {
  const doc = starterDoc();
  const item = { id: "a", title: "Dev", org: "", start: "", end: "" };
  doc.sections.experience = {
    type: "dated",
    label: "Experience",
    items: [
      { ...item, html: "<p></p>" },
      { ...item, id: "b", html: "<p>Built things</p>" },
    ],
  };
  const body = edit(doc);
  expect(body).toContain(
    '<div class="rich" data-f="html" data-rich="1" data-ph="Describe…" data-blank="1"><p></p></div>',
  );
  expect(body).toContain(
    '<div class="rich" data-f="html" data-rich="1" data-ph="Describe…"><p>Built things</p></div>',
  );
});

test("hostile content stays inert in edit mode", () => {
  const doc = starterDoc();
  const profile = doc.sections.profile;
  if (profile?.type !== "profile") throw new Error("starter doc changed");
  profile.fullName = '"><img src=x onerror=alert(1)>';
  doc.sections.experience = {
    type: "dated",
    label: "Experience",
    items: [{ id: 'a"b', title: "<b>", org: "", start: "", end: "", html: "" }],
  };
  const body = edit(doc);
  expect(body).not.toContain("<img src=x");
  expect(body).toContain('data-item="a&quot;b"');
  expect(body).toContain("&lt;b&gt;");
});

test("rich text with only tags, breaks or spaces counts as blank", () => {
  const doc = starterDoc();
  const item = { id: "a", title: "", org: "", start: "", end: "" };
  const blankHtml = [
    "",
    "<p></p>",
    "<p> </p>",
    "<p><br></p>",
    "<p>&nbsp;</p>",
    "<ul><li><p></p></li></ul>",
  ];
  doc.sections.experience = {
    type: "dated",
    label: "Experience",
    items: [...blankHtml, "<p>x</p>", "text"].map((html, i) => ({ ...item, id: `i${i}`, html })),
  };
  const body = renderParts(doc, { edit: true }).body;
  expect(body.match(/data-blank="1"/g)).toHaveLength(blankHtml.length);
});

test("contact details that look like emails are linked, and hostile ones render fast", () => {
  const doc = starterDoc();
  const profile = doc.sections.profile;
  if (profile?.type !== "profile") throw new Error("starter doc changed");
  const html = (c: string) => {
    profile.email = c;
    return renderCv(doc);
  };
  expect(html("a@b.co")).toContain('href="mailto:a@b.co"');
  expect(html("a@b..c")).toContain('href="mailto:a@b..c"');
  for (const notEmail of ["a@b", "@b.co", "a@.b", "a@b@c.co", "a b@c.co"]) {
    expect(html(notEmail), notEmail).not.toContain("mailto:");
  }
  const t0 = performance.now();
  html(`!@!.${"!.".repeat(40_000)} `);
  expect(performance.now() - t0).toBeLessThan(500);
});

test("without a photo the editing page offers an upload box; the CV itself shows nothing", () => {
  const doc = starterDoc();
  expect(edit(doc)).toContain('class="photo photo-add" data-f="photo" data-action="photo"');
  expect(renderCv(doc)).not.toContain('class="photo');

  const profile = doc.sections.profile;
  if (profile?.type !== "profile") throw new Error("starter doc changed");
  profile.photo = PIXEL;
  expect(edit(doc)).not.toContain("photo-add");
});

// Chrome draws the next entry over the current one when a grid row breaks across pages and its list
// items may not split.
test("lakeview lets list items split across pages", () => {
  expect(renderCv({ ...sampleDoc(), template: "lakeview" })).toContain(
    ".item .rich li { break-inside: auto; }",
  );
});

// Screening systems read the PDF's text: wide letter spacing splits words, and partly transparent
// text is painted late, out of its place.
test("no template spaces letters or fades text in a way that breaks text extraction", () => {
  for (const t of templates) {
    const { css } = renderParts({ ...sampleDoc(), template: t.id });
    for (const [, em] of css.matchAll(/letter-spacing:\s*(\.\d+|\d*\.?\d+)em/g))
      expect(Number(em), t.id).toBeLessThanOrEqual(0.06);
    expect(css, t.id).not.toMatch(/letter-spacing:\s*\d*\.?\d+px/);
    expect(css, t.id).not.toMatch(/opacity:\s*0?\.\d/);
    expect(css, t.id).toContain("word-spacing: .04em");
  }
});

test("the templates marked for screening systems are one-column ones", () => {
  const marked = templates.filter((t) => t.screening);
  expect(marked.map((t) => t.id)).toEqual(["classic", "executive", "thread"]);
  for (const t of marked) expect(t.columns, t.id).toBe("single");
});

const placed = (over: Partial<Template> = {}): Template => ({
  ...getTemplate("classic"),
  columns: "banner",
  sidebar: ["education", "skills"],
  ...over,
});

test("a template that places sections ignores the saved column, and leaves the CV alone", () => {
  const doc = sampleDoc(); // side: profile, skills; main: summary, experience, education
  const before = structuredClone(doc);
  expect(placeSections(doc, placed())).toEqual({
    header: ["profile"],
    side: ["education", "skills"],
    main: ["summary", "experience"],
  });
  expect(placeSections(doc, placed({ header: ["summary"] }))).toMatchObject({
    header: ["profile", "summary"],
    main: ["experience"],
  });
  expect(placeSections(doc, placed({ sidebar: ["summary", "education", "skills"] })).side).toEqual([
    "summary",
    "education",
    "skills",
  ]);
  expect(doc).toEqual(before);
});

test("only the built-in Education and Summary move; every skills list does", () => {
  const doc = sampleDoc();
  doc.sections["dated-x"] = { type: "dated", label: "Education", items: [] };
  doc.sections["skills-x"] = { type: "skills", label: "Languages", items: [] };
  doc.layout.main.push("dated-x", "skills-x");
  const out = placeSections(doc, placed());
  expect(out.main).toContain("dated-x");
  expect(out.side).toEqual(["education", "skills-x", "skills"]);
});

test("other templates draw the saved columns", () => {
  const doc = sampleDoc();
  expect(placeSections(doc, getTemplate("classic"))).toEqual({ header: [], ...doc.layout });
});

// Side column first: it is short, so a long Experience stays in one piece in the PDF's text.
test("harbour draws the header, then the sidebar, then the main column", () => {
  const html = renderCv({ ...sampleDoc(), template: "harbour" });
  const at = (s: string) => html.indexOf(s);
  expect(at('<header class="banner">')).toBeGreaterThan(-1);
  expect(at('<header class="banner">')).toBeLessThan(at('<aside class="side">'));
  expect(at('<aside class="side">')).toBeLessThan(at('<main class="main">'));
  expect(html.slice(at('<aside class="side">'), at('<main class="main">'))).toContain(
    "Example University",
  );
});

test("contact items say what they are, in print and in the editor", () => {
  for (const html of [renderCv(sampleDoc()), renderParts(sampleDoc(), { edit: true }).body])
    for (const c of ["c-email", "c-phone", "c-location", "c-link"])
      expect(html).toContain(`<li class="${c}">`);
});

test("harbour's sand headings give way where the accent is too light or too mid for them", () => {
  const draw = (accent?: string) =>
    renderCv({ ...sampleDoc(), template: "harbour", style: accent ? { accent } : {} });
  expect(draw()).toContain("--highlight:#e2cdaa;");
  for (const accent of ["#93c5fd", "#8fa7a6", "#f5d76e", "#2563eb"])
    expect(draw(accent)).toContain("--highlight:var(--on-accent);");
});
