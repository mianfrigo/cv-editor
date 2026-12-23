// One-off: copy CVs from the old local database (Better Auth users) into the database in
// DATABASE_URL (Supabase). People are matched by email, so sign up in the new app first.
// The old database is only read. Safe to run again: rows that already exist are skipped.
//   SOURCE_DATABASE_URL=postgres://cv:cv@localhost:5432/cv pnpm db:import-local
import pg from "pg";

const sourceUrl = process.env.SOURCE_DATABASE_URL;
const targetUrl = process.env.DATABASE_URL;
if (!sourceUrl || !targetUrl) throw new Error("set SOURCE_DATABASE_URL and DATABASE_URL");
if (sourceUrl === targetUrl) throw new Error("the source and target database are the same");

const source = new pg.Client({ connectionString: sourceUrl });
const target = new pg.Client({ connectionString: targetUrl });
await source.connect();
await target.connect();
await source.query("BEGIN READ ONLY");

const { rows: users } = await source.query<{ id: string; email: string }>(
  'SELECT id, email FROM "user"',
);
let copied = 0;
const unmatched: string[] = [];
await target.query("BEGIN");
try {
  for (const u of users) {
    const found = await target.query<{ id: string }>(
      "SELECT id FROM auth.users WHERE lower(email) = lower($1)",
      [u.email],
    );
    const newId = found.rows[0]?.id;
    if (!newId) {
      unmatched.push(u.email);
      continue;
    }
    const { rows: cvs } = await source.query("SELECT * FROM cvs WHERE user_id = $1", [u.id]);
    for (const cv of cvs) {
      const ins = await target.query(
        `INSERT INTO cvs (id, user_id, title, doc, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING`,
        [cv.id, newId, cv.title, cv.doc, cv.created_at, cv.updated_at],
      );
      copied += ins.rowCount ?? 0;
      const { rows: versions } = await source.query("SELECT * FROM cv_versions WHERE cv_id = $1", [
        cv.id,
      ]);
      for (const v of versions) {
        await target.query(
          `INSERT INTO cv_versions (id, cv_id, doc, reason, created_at)
           VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id) DO NOTHING`,
          [v.id, v.cv_id, v.doc, v.reason, v.created_at],
        );
      }
    }
  }
  await target.query("COMMIT");
} catch (e) {
  await target.query("ROLLBACK");
  throw e;
} finally {
  await source.query("ROLLBACK");
  await source.end();
  await target.end();
}
console.log(`copied ${copied} new CVs`);
if (unmatched.length) console.log(`no account yet for: ${unmatched.join(", ")}`);
