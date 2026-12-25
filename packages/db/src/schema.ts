import type { CvDoc } from "@cv/schema";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";

// Users live in Supabase Auth (the `auth.users` table); the app never writes to it.
// The tables below have row level security on and no policies, so Supabase's own
// data API (anon and authenticated keys) cannot read them. The API connects as the
// database owner, which bypasses RLS, and checks ownership itself.
export const cvs = pgTable(
  "cvs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    doc: jsonb("doc").$type<CvDoc>().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [index("cvs_user_id_idx").on(t.userId, t.updatedAt)],
).enableRLS();

export const cvVersions = pgTable(
  "cv_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cvId: uuid("cv_id")
      .notNull()
      .references(() => cvs.id, { onDelete: "cascade" }),
    doc: jsonb("doc").$type<CvDoc>().notNull(),
    reason: text("reason").notNull(), // "autosave" | "restore"
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("cv_versions_cv_id_idx").on(t.cvId, t.createdAt)],
).enableRLS();

/** What the app knows about an account beyond Supabase Auth. Made on the first API request. */
export const profiles = pgTable(
  "profiles",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    role: text("role").$type<"user" | "admin">().notNull().default("user"),
    suspendedAt: timestamp("suspended_at"),
    firstName: text("first_name").notNull().default(""),
    lastName: text("last_name").notNull().default(""),
    headline: text("headline").notNull().default(""),
    phone: text("phone").notNull().default(""),
    country: text("country").notNull().default(""),
    state: text("state").notNull().default(""),
    city: text("city").notNull().default(""),
    photo: text("photo"),
    // True from the invitation until the person finishes the setup form.
    setupPending: boolean("setup_pending").notNull().default(false),
  },
  (t) => [
    check("profiles_role", sql`${t.role} in ('user', 'admin')`),
    uniqueIndex("profiles_one_admin").on(t.role).where(sql`${t.role} = 'admin'`),
  ],
).enableRLS();
