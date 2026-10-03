-- A hidden "Blog" link in the header and the footer's quick links, for
-- menus that already exist (a fresh database gets it from the seed, which
-- runs after the migrations). The client switches it on in Menus once
-- articles are published. Skipped where a /blog link is already there.
WITH targets AS (
  SELECT m."id" AS menu_id,
         COALESCE(MAX(i."sort_order"), -1) + 1 AS next_order
  FROM "menus" m
  LEFT JOIN "menu_items" i ON i."menu_id" = m."id" AND i."parent_id" IS NULL
  WHERE m."key" IN ('header', 'footer_quick_links')
    AND NOT EXISTS (
      SELECT 1 FROM "menu_items" b WHERE b."menu_id" = m."id" AND b."url" = '/blog'
    )
  GROUP BY m."id"
),
inserted AS (
  INSERT INTO "menu_items" ("id", "menu_id", "url", "sort_order", "is_visible", "updated_at")
  SELECT gen_random_uuid(), menu_id, '/blog', next_order, false, CURRENT_TIMESTAMP
  FROM targets
  RETURNING "id"
)
INSERT INTO "menu_item_translations" ("id", "menu_item_id", "locale", "label", "updated_at")
SELECT gen_random_uuid(), inserted."id", labels.locale, labels.label, CURRENT_TIMESTAMP
FROM inserted
CROSS JOIN (VALUES ('en', 'Blog'), ('hi', 'ब्लॉग'), ('bn', 'ব্লগ'), ('or', 'ବ୍ଲଗ୍')) AS labels(locale, label);
