-- CreateEnum
CREATE TYPE "exam_kind" AS ENUM ('national', 'state', 'university', 'merit');

-- AlterTable
ALTER TABLE "entrance_exams" ADD COLUMN "kind" "exam_kind" NOT NULL DEFAULT 'national';
ALTER TABLE "university_courses"
  ADD COLUMN "total_fee_max" INTEGER,
  ADD COLUMN "fee_is_starting_from" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "universities" ADD COLUMN "placement_level" SMALLINT;

-- Fees quoted as a range: the top is never below the start, and "starting
-- from" has no top (that is what the "+" means).
ALTER TABLE "university_courses"
  ADD CONSTRAINT "university_courses_fee_range_valid"
  CHECK (
    ("total_fee_max" IS NULL OR "total_fee_max" >= "total_fee")
    AND ("fee_is_starting_from" = false OR "total_fee_max" IS NULL)
  );

ALTER TABLE "universities"
  ADD CONSTRAINT "universities_placement_level_range"
  CHECK ("placement_level" IS NULL OR "placement_level" BETWEEN 1 AND 5);

-- The exams already in the catalogue, by how admission through them works.
UPDATE "entrance_exams" SET "kind" = 'state'
  WHERE "slug" IN ('ojee', 'wbjee', 'mht-cet', 'kcet', 'comedk');
UPDATE "entrance_exams" SET "kind" = 'university'
  WHERE "slug" IN ('kiitee', 'saat', 'viteee', 'srmjeee', 'bitsat', 'university-own-test');
UPDATE "entrance_exams" SET "kind" = 'merit' WHERE "slug" = 'merit-based';
