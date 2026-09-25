-- A homepage section with nothing to show is left out on its own, so the
-- testimonials section can be on from the start: it appears the day the first
-- testimonial with consent is shown. (It used to start hidden.)
UPDATE "homepage_sections" SET "is_visible" = true WHERE "key" = 'testimonials';
