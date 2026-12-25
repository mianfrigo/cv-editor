import { expect, test } from "vitest";
import { edited, type Fields } from "./settingsForm.ts";

const saved: Fields = {
  email: "ada@example.com",
  firstName: "Ada",
  lastName: "King",
  headline: "Engineer",
  phone: "",
  country: "Germany",
  state: "",
  city: "Munich",
  photo: "data:image/png;base64,AAAA",
};

test("an untouched form has nothing to send", () => {
  expect(edited(saved, saved)).toEqual({ details: {}, email: undefined });
});

// Another tab or device may have saved newer values for the fields left alone.
test("only what was edited is sent", () => {
  expect(edited({ ...saved, city: "Berlin", photo: null }, saved)).toEqual({
    details: { city: "Berlin", photo: null },
    email: undefined,
  });
});

test("an email counts as changed only when it names another address", () => {
  expect(edited({ ...saved, email: " ADA@example.com " }, saved).email).toBeUndefined();
  expect(edited({ ...saved, email: " new@example.com " }, saved)).toEqual({
    details: {},
    email: "new@example.com",
  });
});
