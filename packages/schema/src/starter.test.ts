import { describe, expect, test } from "vitest";
import { CvDoc, starterDoc } from "./index.ts";

const empty = { fullName: "", headline: "", email: "", phone: "", location: "" };
const profile = (owner?: Parameters<typeof starterDoc>[0]) => starterDoc(owner).sections.profile;

describe("starterDoc", () => {
  test("empty details keep the placeholders", () => {
    expect(starterDoc(empty)).toEqual(starterDoc());
    expect(profile()).toMatchObject({ fullName: "Your Name", headline: "Your headline" });
  });

  test("the owner's details fill the profile section", () => {
    const owner = {
      fullName: "Ada King",
      headline: "Engineer",
      email: "ada@example.com",
      phone: "+44 1",
      location: "Munich, Germany",
      photo: "data:image/png;base64,AAAA",
    };
    expect(profile(owner)).toMatchObject({ type: "profile", links: [], ...owner });
  });

  test("long values are cut to what a CV accepts", () => {
    const long = "a".repeat(401);
    const doc = starterDoc({
      fullName: long,
      headline: long,
      email: long,
      phone: long,
      location: long,
    });
    expect(CvDoc.safeParse(doc).success).toBe(true);
  });
});
