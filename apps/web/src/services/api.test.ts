import { starterDoc } from "@cv/schema";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ApiError, api, clearOnUserChange, signOutHere } from "./api.ts";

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
    await expect(api.pdf("x", { title: "t", doc: starterDoc() })).rejects.toThrow(ApiError);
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

describe("PDF export", () => {
  const doc = starterDoc();
  const send = async (title: string) => {
    const fetch = vi.fn(async (_path: string, _init?: RequestInit) => new Response("%PDF"));
    vi.stubGlobal("fetch", fetch);
    await api.pdf("x", { title, doc });
    return fetch.mock.calls[0] ?? [];
  };

  test("sends the document on screen, not the saved copy", async () => {
    const [path, init] = await send("Mine");
    expect(path).toBe("/api/cvs/x/pdf");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({ title: "Mine", doc });
  });

  test("still has a title when the field was cleared", async () => {
    const [, init] = await send("");
    expect(JSON.parse(String(init?.body)).title).toBe("Untitled CV");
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

describe("signing out", () => {
  beforeEach(() => signOut.mockClear());

  test("revokes every session when the server answers", async () => {
    await signOutHere();
    expect(signOut.mock.calls).toEqual([[]]);
  });

  test("still removes this browser's session when the server does not", async () => {
    signOut.mockResolvedValueOnce({ error: new Error("offline") } as never);
    await signOutHere();
    expect(signOut.mock.calls).toEqual([[], [{ scope: "local" }]]);
  });
});
