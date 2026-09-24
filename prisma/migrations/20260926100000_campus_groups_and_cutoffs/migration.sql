-- CreateEnum
CREATE TYPE "cutoff_category" AS ENUM ('general', 'obc', 'sc', 'st', 'ews');

-- CreateTable
CREATE TABLE "university_groups" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "university_groups_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "university_groups_slug_key" ON "university_groups"("slug");

-- AlterTable
ALTER TABLE "universities" ADD COLUMN "group_id" UUID;
CREATE INDEX "universities_group_id_idx" ON "universities"("group_id");
ALTER TABLE "universities" ADD CONSTRAINT "universities_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "university_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "admission_cutoffs" (
    "id" UUID NOT NULL,
    "university_course_id" UUID NOT NULL,
    "entrance_exam_id" UUID NOT NULL,
    "year" SMALLINT NOT NULL,
    "category" "cutoff_category" NOT NULL DEFAULT 'general',
    "opening_rank" INTEGER,
    "closing_rank" INTEGER NOT NULL,
    "source_url" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_cutoffs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "admission_cutoffs_university_course_id_entrance_exam_id_yea_key" ON "admission_cutoffs"("university_course_id", "entrance_exam_id", "year", "category");
CREATE INDEX "admission_cutoffs_entrance_exam_id_year_idx" ON "admission_cutoffs"("entrance_exam_id", "year");
ALTER TABLE "admission_cutoffs" ADD CONSTRAINT "admission_cutoffs_university_course_id_fkey" FOREIGN KEY ("university_course_id") REFERENCES "university_courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "admission_cutoffs" ADD CONSTRAINT "admission_cutoffs_entrance_exam_id_fkey" FOREIGN KEY ("entrance_exam_id") REFERENCES "entrance_exams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A cutoff is a real rank from a real year: the opening rank never passes
-- the closing rank.
ALTER TABLE "admission_cutoffs"
  ADD CONSTRAINT "admission_cutoffs_ranks_valid"
  CHECK (
    "closing_rank" >= 1
    AND ("opening_rank" IS NULL OR ("opening_rank" >= 1 AND "opening_rank" <= "closing_rank"))
    AND "year" BETWEEN 2000 AND 2100
  );
