import { db, profiles } from "@cv/db";
import { ProfilePatch, ProfileSetup } from "@cv/schema";
import { eq } from "drizzle-orm";
import { type Context, Hono } from "hono";
import { createFactory } from "hono/factory";
import { z } from "zod";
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
  setupPending: p.setupPending,
});

// Without it the body is not read, and a save would report success having changed nothing.
const jsonBody = z.object({ "content-type": z.string().regex(/^application\/json\b/i) });

const { defineHandler } = createFactory<AuthEnv>();

export const meRoutes = new Hono<AuthEnv>()
  .use(requireUser)

  .get(
    "/",
    defineHandler((c) => c.json(dto(c, c.var.profile))),
  )

  // Email and password are Supabase's: the web app changes those there.
  .patch(
    "/",
    defineHandler({ header: jsonBody, json: ProfilePatch })(async (c, { json }) => {
      if (Object.keys(json).length === 0) return c.json(dto(c, c.var.profile));
      const [row] = await db
        .update(profiles)
        .set(json)
        .where(eq(profiles.userId, c.var.userId))
        .returning();
      return c.json(dto(c, row ?? c.var.profile));
    }),
  )

  .post(
    "/setup",
    defineHandler({ header: jsonBody, json: ProfileSetup })(async (c, { json }) => {
      const [row] = await db
        .update(profiles)
        .set({ ...json, setupPending: false })
        .where(eq(profiles.userId, c.var.userId))
        .returning();
      return c.json(dto(c, row ?? c.var.profile));
    }),
  );
