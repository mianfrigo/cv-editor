import { drizzle } from "drizzle-orm/node-postgres";

export * from "./schema.ts";

export const db = drizzle({ connection: process.env.DATABASE_URL ?? "" });
