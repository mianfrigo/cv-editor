import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { accounts } from "./accounts.ts";

// Supabase is never called: fetch is answered here.
const ID = "00000000-0000-4000-8000-000000000000";
const sent: string[] = [];
const answer = (status: number, body: unknown) =>
  vi.stubGlobal("fetch", async (url: string | URL, init?: RequestInit) => {
    new Headers(init?.headers); // a real fetch refuses a malformed header, quoting it
    sent.push(String(url));
    return Response.json(body, { status });
  });
const actions = [
  () => accounts.ban(ID, true),
  () => accounts.remove(ID),
  () => accounts.sendReset("a@example.com"),
  () => accounts.invite("a@example.com"),
];

beforeEach(() => {
  sent.length = 0;
  vi.stubEnv("SUPABASE_URL", "https://test-project.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sk_test");
  vi.stubEnv("APP_URL", "http://localhost:5173");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("a request that cannot be sent does not put the key in the error", async () => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sk_FAKE\nSECRET");
  answer(200, {});
  for (const action of actions) {
    const error = await action().then(
      () => new Error("resolved"),
      (e: Error) => e,
    );
    expect(error.message).toBe("Could not reach Supabase; check the server's settings");
  }
});

test("what Supabase itself answers is passed on", async () => {
  answer(422, { msg: "User not found" });
  for (const action of actions) await expect(action()).rejects.toThrow("User not found");
});

test("a trailing slash in APP_URL does not double up in the reset link", async () => {
  vi.stubEnv("APP_URL", "http://localhost:5173/");
  answer(200, {});
  await accounts.sendReset("a@example.com");
  expect(new URL(sent[0] ?? "").searchParams.get("redirect_to")).toBe(
    "http://localhost:5173/reset-password",
  );
});

test("an invitation links to the accept page", async () => {
  vi.stubEnv("APP_URL", "http://localhost:5173/");
  answer(200, { id: ID });
  expect(await accounts.invite("a@example.com")).toBe(ID);
  expect(new URL(sent[0] ?? "").searchParams.get("redirect_to")).toBe(
    "http://localhost:5173/accept-invite",
  );
});

test("an address that already has an account is not an error", async () => {
  answer(422, { error_code: "email_exists", msg: "already registered" });
  expect(await accounts.invite("a@example.com")).toBeNull();
});
