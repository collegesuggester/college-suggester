-- CreateEnum
CREATE TYPE "application_status" AS ENUM ('shortlisted', 'applied', 'offer_received', 'admitted', 'rejected', 'withdrawn');

-- CreateTable
CREATE TABLE "applications" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "university_id" UUID NOT NULL,
    "course_text" VARCHAR(100),
    "status" "application_status" NOT NULL DEFAULT 'shortlisted',
    "note" VARCHAR(500),
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "applications_lead_id_created_at_idx" ON "applications"("lead_id", "created_at");

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "universities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

