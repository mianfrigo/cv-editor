import { expect, test } from "vitest";
import { previewDoc } from "./preview.ts";

const details = {
  firstName: " Ada ",
  lastName: "Ferreira",
  headline: " Engineer ",
  phone: "+351 900 000 000",
  country: "Portugal",
  state: "Lisboa",
  city: "Sintra",
};
const profile = (doc: ReturnType<typeof previewDoc>) => doc.sections.profile;

test("the preview page carries what has been typed, as a new CV would", () => {
  const doc = previewDoc(details, "ada@example.com");
  expect(doc.template).toBe("banner");
  expect(profile(doc)).toMatchObject({
    fullName: "Ada Ferreira",
    headline: "Engineer",
    email: "ada@example.com",
    phone: "+351 900 000 000",
    location: "Sintra, Portugal",
    links: [],
  });
  expect(profile(previewDoc({ ...details, city: "" }, ""))).toMatchObject({
    location: "Lisboa, Portugal",
  });
});

test("before anything is typed it holds placeholders, and nobody's details", () => {
  expect(profile(previewDoc({}, ""))).toMatchObject({
    fullName: "Your Name",
    headline: "Your headline",
    email: "",
    phone: "",
    location: "",
    links: [],
  });
});
