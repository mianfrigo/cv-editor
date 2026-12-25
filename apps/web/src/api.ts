import type { AiTask, CvDoc, ProfilePatch } from "@cv/schema";
import { useQuery } from "@tanstack/react-query";
import { authHeader, supabase } from "./supabase.ts";

export type Cv = { id: string; title: string; updatedAt: string; doc: CvDoc };
export type Version = { id: string; reason: string; createdAt: string };
export type Me = Required<ProfilePatch> & { email: string; role: "user" | "admin" };
/** An account as the admin sees it. */
export type Account = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: "user" | "admin";
  suspended: boolean;
  joinedAt: string | null;
  cvCount: number;
};

export class ApiError extends Error {
  status: number;
  /** The server's `error` field, or "". */
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** The error for a failed response. A suspended account is signed out on the spot. */
async function failure(res: Response, message: string) {
  const code = await res.json().then(
    (b) => String(b?.error ?? ""),
    () => "",
  );
  if (res.status === 403 && code === "suspended") {
    await supabase.auth.signOut({ scope: "local" });
    location.assign("/login?suspended=1");
  }
  return new ApiError(res.status, code, message);
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(await authHeader()), ...init.headers },
  });
  if (!res.ok) throw await failure(res, `${init.method ?? "GET"} ${path}: ${res.status}`);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/**
 * Fetches a PDF, trying once more if the server dropped the request. It restarts under
 * `pnpm dev` and on deploys, which otherwise surfaces as a failed export. 503 (busy) is
 * the server asking to wait, so that one is not retried.
 */
async function fetchPdf(path: string, init: RequestInit): Promise<Response> {
  const res = await fetch(path, init).catch(() => undefined);
  if (res && (res.ok || res.status < 500 || res.status === 503)) return res;
  await new Promise((done) => setTimeout(done, 1500));
  return fetch(path, init);
}

export const api = {
  me: () => call<Me>("/api/me"),
  updateMe: (patch: ProfilePatch) =>
    call<Me>("/api/me", { method: "PATCH", body: JSON.stringify(patch) }),
  users: () => call<Account[]>("/api/admin/users"),
  userAction: (id: string, action: "suspend" | "restore" | "reset-password") =>
    call<void>(`/api/admin/users/${id}/${action}`, { method: "POST" }),
  deleteUser: (id: string) => call<void>(`/api/admin/users/${id}`, { method: "DELETE" }),
  list: () => call<Cv[]>("/api/cvs"),
  create: (title: string) =>
    call<Cv>("/api/cvs", { method: "POST", body: JSON.stringify({ title }) }),
  get: (id: string) => call<Cv>(`/api/cvs/${id}`),
  patch: (id: string, patch: unknown) =>
    call<Cv>(`/api/cvs/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/merge-patch+json" },
      body: JSON.stringify(patch),
    }),
  remove: (id: string) => call<void>(`/api/cvs/${id}`, { method: "DELETE" }),
  versions: (id: string) => call<Version[]>(`/api/cvs/${id}/versions`),
  restore: (id: string, versionId: string) =>
    call<Cv>(`/api/cvs/${id}/versions/${versionId}/restore`, { method: "POST" }),
  /** The PDF of the document as it is on screen, unsaved edits included. */
  pdf: async (id: string, { title, doc }: { title: string; doc: CvDoc }) => {
    const res = await fetchPdf(`/api/cvs/${id}/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeader()) },
      // The server wants a title; the field can be cleared while typing a new one.
      body: JSON.stringify({ title: title || "Untitled CV", doc }),
    });
    if (!res.ok)
      throw await failure(
        res,
        res.status === 503 ? "Busy, try again in a moment." : `PDF export: ${res.status}`,
      );
    return res.blob();
  },
};

/** Streams the AI suggestion, calling onText with the text so far. */
export async function suggest(
  body: { task: AiTask; text: string; context?: string; language?: string },
  onText: (soFar: string) => void,
  signal: AbortSignal,
): Promise<string> {
  const res = await fetch("/api/ai/suggest", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify(body),
    signal,
  });
  if (res.status === 429) throw new Error("Too many AI requests. Try again later.");
  if (!res.ok || !res.body) throw await failure(res, `AI request failed: ${res.status}`);
  let text = "";
  for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
    text += chunk;
    onText(text);
  }
  return text;
}

/**
 * Signs out. When the server cannot be told, auth-js keeps the session, so drop this browser's
 * copy anyway: the sign-in screen must not be shown over a session that still works.
 */
export async function signOutHere() {
  const { error } = await supabase.auth.signOut();
  if (error) await supabase.auth.signOut({ scope: "local" });
}

/** The signed-in account. */
export const useMe = () => useQuery({ queryKey: ["me"], queryFn: api.me });

/** Drops cached data whenever the signed-in account goes or changes, however that happens. */
export function clearOnUserChange(cache: { clear: () => void }) {
  let id: string | undefined;
  supabase.auth.onAuthStateChange((_event, session) => {
    const next = session?.user.id;
    if (id && next !== id) cache.clear();
    id = next;
  });
}
