import { describe, expect, test } from "vitest";
import { acceptsUrlSession } from "./sessionUrl.ts";

const at = (path: string) => new URL(`http://localhost:5173${path}`);
const tokens = { access_token: "a", refresh_token: "r", type: "recovery" };

describe("a session in the address", () => {
  test("is taken on the password reset page", () => {
    expect(acceptsUrlSession(at("/reset-password"), tokens)).toBe(true);
    expect(acceptsUrlSession(at("/reset-password"), { error: "access_denied" })).toBe(true);
  });

  test("is ignored on every other page", () => {
    for (const path of ["/", "/login", "/settings", "/cv/1", "/reset-password-x"])
      expect(acceptsUrlSession(at(path), tokens)).toBe(false);
  });

  // auth-js treats "true" as a sign-in from the address and then skips the stored session.
  test("the reset page without one still restores the stored session", () => {
    expect(acceptsUrlSession(at("/reset-password"), {})).toBe(false);
  });
});
