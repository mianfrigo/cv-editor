import { createMiddleware } from "hono/factory";
import type { AuthEnv } from "./auth.ts";

/**
 * At most `max` requests per user in any `windowMs`; over that is a 429 with Retry-After.
 * Run it after requireUser.
 */
// ponytail: counts live in this process, so they reset on restart and are per instance. Use a
// shared store (Redis, or a table) if the API ever runs on more than one instance.
export function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return createMiddleware<AuthEnv>(async (c, next) => {
    const now = Date.now();
    const recent = (hits.get(c.var.userId) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      hits.set(c.var.userId, recent);
      const wait = Math.ceil(((recent[0] ?? now) + windowMs - now) / 1000);
      return c.json({ error: "rate limited" }, 429, { "Retry-After": String(wait) });
    }
    recent.push(now);
    hits.set(c.var.userId, recent);
    await next();
  });
}
