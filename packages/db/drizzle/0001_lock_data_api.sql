-- Supabase exposes the public schema through its data API with the anon and authenticated roles.
-- RLS is already on with no policies; also take the table privileges away so a policy added by
-- mistake later does not open these tables. The API connects as the database owner.
REVOKE ALL ON TABLE "cvs", "cv_versions" FROM anon, authenticated;
