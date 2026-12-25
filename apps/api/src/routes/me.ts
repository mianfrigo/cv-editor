import { db, profiles } from "@cv/db";
import { ProfilePatch } from "@cv/schema";
import { eq } from "drizzle-orm";
import { type Context, Hono } from "hono";
import { type AuthEnv, requireUser } from "../middleware/auth.ts";

const dto = (c: Context<AuthEnv>, p: AuthEnv["Variables"]["profile"]) => ({
  email: c.var.email,
  role: p.role,
  firstName: p.firstName,
  lastName: p.lastName,
  headline: p.headline,
  phone: p.phone,
  country: p.country,
  state: p.state,
  city: p.city,
  photo: p.photo,
});

export const meRoutes = new Hono<AuthEnv>()
  .use(requireUser)

  .get("/", (c) => c.json(dto(c, c.var.profile)))

  // Email and password are Supabase's: the web app changes those there.
  .patch("/", async (c) => {
    const parsed = ProfilePatch.safeParse(await c.req.json().catch(() => undefined));
    if (!parsed.success) return c.json({ error: "invalid", issues: parsed.error.issues }, 400);
    if (Object.keys(parsed.data).length === 0) return c.json(dto(c, c.var.profile));
    const [row] = await db
      .update(profiles)
      .set(parsed.data)
      .where(eq(profiles.userId, c.var.userId))
      .returning();
    return c.json(dto(c, row ?? c.var.profile));
  });
