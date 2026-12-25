import { serveStatic } from "@hono/node-server/serve-static";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { compress } from "hono/compress";
import { defineHandler } from "hono/handler";
import { logger } from "hono/logger";
import { adminRoutes } from "./routes/admin.ts";
import { aiRoutes } from "./routes/ai.ts";
import { cvRoutes } from "./routes/cvs.ts";
import { meRoutes } from "./routes/me.ts";

export const app = new Hono();

if (process.env.NODE_ENV !== "test") app.use(logger());

// Nothing may frame the app, so a click cannot be lured onto a button such as the admin's Restore.
// Only the app's own script files run, so markup that slips past the sanitiser cannot.
const CSP = "script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'";
app.use(async (c, next) => {
  await next();
  c.header("X-Frame-Options", "DENY");
  c.header("Content-Security-Policy", CSP);
});

// Above the largest CV the schema accepts, and checked before a body is read into memory.
app.use("/api/*", bodyLimit({ maxSize: 2_000_000 }));

app.get(
  "/health",
  defineHandler((c) => c.json({ ok: true })),
);
app.route("/api/cvs", cvRoutes);
app.route("/api/ai", aiRoutes);
app.route("/api/me", meRoutes);
app.route("/api/admin", adminRoutes);

// In production the API also serves the built web app, so everything is one origin.
const webDist = process.env.WEB_DIST;
if (webDist) {
  // Build files carry a hash of their content in the name, so a browser may keep one for good.
  // Everything else is asked for again on each visit, or a deploy would not reach it.
  const keep = (value: string) => (_path: string, c: Context) => c.header("Cache-Control", value);
  const revalidate = keep("no-cache");

  // Only what gets this far is compressed: the API has answered before, so the AI stream is not.
  app.use("/*", compress());
  app.use(
    "/assets/*",
    serveStatic({ root: webDist, onFound: keep("public, max-age=31536000, immutable") }),
  );
  app.use("/*", serveStatic({ root: webDist, onFound: revalidate }));
  app.get("*", serveStatic({ path: `${webDist}/index.html`, onFound: revalidate }));
}
