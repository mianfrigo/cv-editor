import type { AiTask, CvDoc } from "@cv/schema";
import { authHeader } from "./supabase.ts";

export type Cv = { id: string; title: string; updatedAt: string; doc: CvDoc };
export type Version = { id: string; reason: string; createdAt: string };

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(await authHeader()), ...init.headers },
  });
  if (!res.ok) throw new Error(`${init.method ?? "GET"} ${path}: ${res.status}`);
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
  /** The saved CV as a PDF. */
  pdf: async (id: string) => {
    const res = await fetchPdf(`/api/cvs/${id}/pdf`, { headers: await authHeader() });
    if (!res.ok)
      throw new Error(
        res.status === 503 ? "Busy, try again in a moment." : `PDF export: ${res.status}`,
      );
    return res.blob();
  },
  /** The PDF of the given (possibly unsaved) document. */
  previewPdf: async (id: string, body: { title: string; doc: CvDoc }) => {
    const res = await fetchPdf(`/api/cvs/${id}/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeader()) },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`PDF preview: ${res.status}`);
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
  if (res.status === 429) throw new Error("Too many AI requests. Try again in a few minutes.");
  if (!res.ok || !res.body) throw new Error(`AI request failed: ${res.status}`);
  let text = "";
  for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
    text += chunk;
    onText(text);
  }
  return text;
}
