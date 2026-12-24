import { Hono } from "hono";
import { type AuthEnv, requireUser } from "./auth.ts";

export const meRoutes = new Hono<AuthEnv>().use(requireUser).get("/", (c) => {
  const { role, firstName, lastName, headline, phone, country, state, city, photo } = c.var.profile;
  return c.json({
    email: c.var.email,
    role,
    firstName,
    lastName,
    headline,
    phone,
    country,
    state,
    city,
    photo,
  });
});
