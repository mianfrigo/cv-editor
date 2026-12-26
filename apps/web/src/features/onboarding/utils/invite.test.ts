import { expect, test } from "vitest";
import { inviteScreen, inviteToken, rejected, startStep } from "./invite.ts";

test("the token is read from the fragment of an invite link only", () => {
  expect(inviteToken("#token_hash=abc&type=invite")).toBe("abc");
  expect(inviteToken("#token_hash=abc&type=recovery")).toBeNull();
  expect(inviteToken("#token_hash=&type=invite")).toBeNull();
  expect(inviteToken("")).toBeNull();
});

test("what the page shows", () => {
  const s = { token: false, session: false, setupPending: undefined, expired: false };
  expect(inviteScreen({ ...s, session: undefined })).toBe("loading");
  expect(inviteScreen({ ...s, token: true })).toBe("accept");
  expect(inviteScreen({ ...s, token: true, expired: true })).toBe("expired");
  expect(inviteScreen(s)).toBe("login");
  // Signed in already: the link is ignored, and only unfinished setup keeps them on this page.
  expect(inviteScreen({ ...s, token: true, session: true })).toBe("loading");
  expect(inviteScreen({ ...s, token: true, session: true, setupPending: false })).toBe("home");
  expect(inviteScreen({ ...s, token: true, session: true, setupPending: true })).toBe("setup");
  expect(inviteScreen({ ...s, session: true })).toBe("loading");
  expect(inviteScreen({ ...s, session: true, setupPending: true })).toBe("setup");
  expect(inviteScreen({ ...s, session: true, setupPending: false })).toBe("home");
});

test("only a refused link reads as expired", () => {
  expect(rejected({ code: "otp_expired", status: 403, message: "x" })).toEqual({ expired: true });
  expect(rejected({ code: "user_banned", status: 403, message: "x" })).toEqual({
    expired: false,
    message: "This account is suspended.",
  });
  const offline = {
    expired: false,
    message: "Could not connect. Check your connection and try again.",
  };
  expect(rejected({ message: "Failed to fetch", status: 0 })).toEqual(offline);
  expect(rejected({ status: 503, message: "HTTP 503" })).toEqual(offline);
  expect(rejected({ status: 429, message: "slow down" })).toEqual({
    expired: false,
    message: "slow down",
  });
});

test("setup resumes after the password", () => {
  expect(startStep(undefined)).toBe(1);
  expect(startStep({ password_set: true })).toBe(2);
});
