import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { logger } from "hono/logger";
import { adminRoutes } from "./admin.ts";
import { aiRoutes } from "./ai.ts";
import { cvRoutes } from "./cvs.ts";
import { meRoutes } from "./me.ts";

export const app = new Hono();

if (process.env.NODE_ENV !== "test") app.use(logger());

app.get("/health", (c) => c.json({ ok: true }));
app.route("/api/cvs", cvRoutes);
app.route("/api/ai", aiRoutes);
app.route("/api/me", meRoutes);
app.route("/api/admin", adminRoutes);

// In production the API also serves the built web app, so everything is one origin.
const webDist = process.env.WEB_DIST;
if (webDist) {
  app.use("/*", serveStatic({ root: webDist }));
  app.get("*", serveStatic({ path: `${webDist}/index.html` }));
}
