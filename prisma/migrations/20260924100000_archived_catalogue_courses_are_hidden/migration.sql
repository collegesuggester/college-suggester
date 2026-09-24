-- An archived course is never on the website (ADM-09), the same rule as for
-- universities and a university's course rows: the public pages only read
-- "live" rows, so archiving must always hide too.
ALTER TABLE "courses"
  ADD CONSTRAINT "courses_archived_is_hidden"
  CHECK ("archived_at" IS NULL OR "visibility" = 'hidden');
