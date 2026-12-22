import { starterDoc } from "@cv/schema";
import { expect, test } from "vitest";
import { renderCv } from "./index.ts";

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
