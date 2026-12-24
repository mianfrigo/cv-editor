import { beforeEach, describe, expect, test, vi } from "vitest";
import { ApiError, api, clearOnUserChange } from "./api.ts";

const signOut = vi.hoisted(() => vi.fn(async () => ({ error: null })));
type Listener = (event: string, session: { user: { id: string } } | null) => void;
const onAuthStateChange = vi.hoisted(() => vi.fn<(listener: Listener) => void>());
vi.mock("./supabase.ts", () => ({
  authHeader: async () => ({}),
  supabase: { auth: { signOut, onAuthStateChange } },
}));

const assign = vi.fn();
const respond = (status: number, body: unknown) =>
  vi.stubGlobal("fetch", async () => Response.json(body, { status }));

describe("API errors", () => {
  beforeEach(() => {
    signOut.mockClear();
    assign.mockClear();
    vi.stubGlobal("location", { assign });
  });

  test("a suspended account is signed out and sent to the login screen", async () => {
    respond(403, { error: "suspended" });
    await expect(api.list()).rejects.toThrow(ApiError);
    expect(signOut).toHaveBeenCalled();
    expect(assign).toHaveBeenCalledWith("/login?suspended=1");
  });

  test("the PDF export signs a suspended account out too", async () => {
    respond(403, { error: "suspended" });
    await expect(api.pdf("x")).rejects.toThrow(ApiError);
    expect(assign).toHaveBeenCalledWith("/login?suspended=1");
  });

  test("the server's message comes with the error", async () => {
    respond(502, { error: "Supabase is down" });
    await expect(api.userAction("x", "suspend")).rejects.toMatchObject({
      status: 502,
      code: "Supabase is down",
    });
    expect(signOut).not.toHaveBeenCalled();
  });
});

test("cached data is dropped when the signed-in account goes or changes", () => {
  const clear = vi.fn();
  clearOnUserChange({ clear });
  const emit = onAuthStateChange.mock.calls[0]?.[0] as Listener;
  emit("INITIAL_SESSION", { user: { id: "a" } });
  emit("TOKEN_REFRESHED", { user: { id: "a" } });
  expect(clear).not.toHaveBeenCalled();
  emit("SIGNED_OUT", null);
  expect(clear).toHaveBeenCalledTimes(1);
  emit("SIGNED_IN", { user: { id: "b" } });
  expect(clear).toHaveBeenCalledTimes(1);
  emit("SIGNED_IN", { user: { id: "c" } });
  expect(clear).toHaveBeenCalledTimes(2);
});
