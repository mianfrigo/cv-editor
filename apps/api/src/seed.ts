// Local development only: creates a demo user and a sample CV.
// Run with `pnpm db:seed`. Safe to run more than once.
import { cvs, db, user } from "@cv/db";
import { type CvDoc, starterDoc } from "@cv/schema";
import { eq } from "drizzle-orm";
import { auth } from "./auth.ts";

if (process.env.NODE_ENV === "production") throw new Error("seed is for local development only");

const email = process.env.SEED_EMAIL;
const password = process.env.SEED_PASSWORD;
if (!email || !password) throw new Error("set SEED_EMAIL and SEED_PASSWORD in .env");

let [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
if (!existing) {
  // Through Better Auth, so the password is hashed the same way as a real sign-up.
  const res = await auth.api.signUpEmail({ body: { email, password, name: "Demo User" } });
  existing = { id: res.user.id };
  console.log(`created user ${email}`);
} else {
  console.log(`user ${email} already exists`);
}

const [hasCv] = await db
  .select({ id: cvs.id })
  .from(cvs)
  .where(eq(cvs.userId, existing.id))
  .limit(1);
if (!hasCv) {
  await db.insert(cvs).values({ userId: existing.id, title: "Sample CV", doc: sampleDoc() });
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
