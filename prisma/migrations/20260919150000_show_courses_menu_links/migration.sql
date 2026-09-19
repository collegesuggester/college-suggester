-- The course pages now exist (CRS-01…03), so the "Courses" links that were
-- seeded hidden while they were being built are switched on — once, when
-- this feature arrives. Only links still hidden are touched; after this the
-- menu is the admin's to arrange.
UPDATE "menu_items"
SET "is_visible" = true, "updated_at" = CURRENT_TIMESTAMP
WHERE "url" = '/courses' AND "is_visible" = false;
