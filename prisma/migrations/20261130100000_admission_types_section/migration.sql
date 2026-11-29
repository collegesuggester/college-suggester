-- The brand banner picture became a real section: the admission types and the
-- client's trust strip, in text (translated, readable on phones). Same row,
-- new name, so wherever the client had moved or hidden it is kept.
UPDATE "homepage_sections" SET "key" = 'admission_types' WHERE "key" = 'brand_banner';
