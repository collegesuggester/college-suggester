-- An archived university is never on the website (ADM-09). The public pages
-- only read "live" rows, so archiving must always hide too; this makes it
-- impossible to archive something and leave it showing by mistake.
ALTER TABLE "universities"
  ADD CONSTRAINT "universities_archived_is_hidden"
  CHECK ("archived_at" IS NULL OR "visibility" = 'hidden');
