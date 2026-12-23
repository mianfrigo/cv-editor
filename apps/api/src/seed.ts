// Local development only: adds a sample CV to an existing account.
// Sign up in the app (or in the Supabase dashboard) first, then run `pnpm db:seed` with SEED_EMAIL set.
// On a local Postgres (Supabase Auth stays hosted) also set SEED_USER_ID, the account's UID from
// Supabase > Authentication > Users: it is copied into the local auth.users stand-in, because cvs.user_id
// references that table. Safe to run more than once.
import { cvs, db } from "@cv/db";
import { type CvDoc, starterDoc } from "@cv/schema";
import { eq, sql } from "drizzle-orm";

if (process.env.NODE_ENV === "production") throw new Error("seed is for local development only");

const email = process.env.SEED_EMAIL;
if (!email) throw new Error("set SEED_EMAIL in .env to the email of an account you signed up with");

const userId = process.env.SEED_USER_ID;
if (userId) {
  const host = new URL(process.env.DATABASE_URL ?? "postgres://x@invalid/").hostname;
  if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
    throw new Error(
      "SEED_USER_ID only applies to a local database: Supabase already has the account",
    );
  }
  await db.execute(
    sql`insert into auth.users (id, email) values (${userId}, ${email}) on conflict (id) do nothing`,
  );
}

const { rows } = await db.execute<{ id: string }>(
  sql`select id from auth.users where lower(email) = lower(${email})`,
);
const owner = rows[0];
if (!owner) throw new Error(`no account for ${email} yet: sign up first`);

const [hasCv] = await db.select({ id: cvs.id }).from(cvs).where(eq(cvs.userId, owner.id)).limit(1);
if (hasCv) {
  console.log("account already has a CV");
} else {
  await db.insert(cvs).values({ userId: owner.id, title: "Sample CV", doc: sampleDoc() });
  console.log("created sample CV");
}

await db.$client.end();

function sampleDoc(): CvDoc {
  const doc = starterDoc();
  doc.sections.profile = {
    type: "profile",
    fullName: "Jordan Lee",
    headline: "Product designer",
    email: "jordan@example.com",
    phone: "",
    location: "Lisbon",
    links: ["example.com/jordan"],
  };
  doc.sections.summary = {
    type: "text",
    label: "Summary",
    html: "<p>Product designer with six years of experience shaping web and mobile apps, from early research to shipped features.</p>",
  };
  doc.sections.experience = {
    type: "dated",
    label: "Experience",
    items: [
      {
        id: "exp1",
        title: "Senior Product Designer",
        org: "Northwind Apps",
        start: "2022",
        end: "Present",
        html: "<ul><li><p>Led the redesign of the onboarding flow.</p></li><li><p>Built and maintained the design system.</p></li></ul>",
      },
      {
        id: "exp2",
        title: "Product Designer",
        org: "Contoso Studio",
        start: "2019",
        end: "2022",
        html: "<p>Designed booking and payment flows for client projects.</p>",
      },
    ],
  };
  doc.sections.education = {
    type: "dated",
    label: "Education",
    items: [
      {
        id: "edu1",
        title: "BA Communication Design",
        org: "Example University",
        start: "2015",
        end: "2019",
        html: "",
      },
    ],
  };
  doc.sections.skills = {
    type: "skills",
    label: "Skills",
    items: [
      { id: "sk1", name: "Figma", level: 5 },
      { id: "sk2", name: "User research", level: 4 },
      { id: "sk3", name: "Prototyping", level: 4 },
    ],
  };
  return doc;
}
