import { Hono } from "hono";
import { expect, test, vi } from "vitest";
import type { AuthEnv } from "./auth.ts";
import { rateLimit } from "./ratelimit.ts";

test("limits each user separately and frees up when the window passes", async () => {
  vi.useFakeTimers();
  const app = new Hono<AuthEnv>()
    .use(async (c, next) => {
      c.set("userId", c.req.header("x-user") ?? "a");
      await next();
    })
    .use(rateLimit(2, 60_000))
    .get("/", (c) => c.text("ok"));
  const get = (user: string) => app.request("/", { headers: { "x-user": user } });

  expect((await get("a")).status).toBe(200);
  expect((await get("a")).status).toBe(200);
  const blocked = await get("a");
  expect(blocked.status).toBe(429);
  expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
  expect((await get("b")).status).toBe(200);

  vi.advanceTimersByTime(60_001);
  expect((await get("a")).status).toBe(200);
  vi.useRealTimers();
});

test("a shared key caps all users together", async () => {
  const app = new Hono<AuthEnv>()
    .use(async (c, next) => {
      c.set("userId", c.req.header("x-user") ?? "a");
      await next();
    })
    .use(rateLimit(2, 60_000, () => "all"))
    .get("/", (c) => c.text("ok"));
  const get = (user: string) => app.request("/", { headers: { "x-user": user } });

  expect((await get("a")).status).toBe(200);
  expect((await get("b")).status).toBe(200);
  expect((await get("c")).status).toBe(429);
});
