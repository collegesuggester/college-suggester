-- The highlights slider (the client's brand banner as real, translated
-- slides) as a homepage section of its own, so it can be shown, hidden and
-- moved like the others (ADM-07). It starts first below the top of the page,
-- ahead of every section the client has already arranged, without moving them.
INSERT INTO "homepage_sections" ("id", "key", "is_visible", "sort_order")
VALUES (gen_random_uuid(), 'promo_slider', true, -2)
ON CONFLICT ("key") DO NOTHING;
