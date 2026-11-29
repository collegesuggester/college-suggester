-- The client's brand banner (public/images/brand-banner.jpg) as a homepage
-- section of its own, so it can be shown, hidden and moved like the others
-- (ADM-07). It starts first below the top of the page: sort order -1 puts it
-- ahead of every section the client has already arranged, without moving them.
INSERT INTO "homepage_sections" ("id", "key", "is_visible", "sort_order")
VALUES (gen_random_uuid(), 'brand_banner', true, -1)
ON CONFLICT ("key") DO NOTHING;
