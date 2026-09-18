-- CreateEnum
CREATE TYPE "partner_application_status" AS ENUM ('new', 'on_hold', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "contact_channel" AS ENUM ('call', 'whatsapp');

-- CreateTable
CREATE TABLE "partner_applications" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state_id" UUID,
    "qualification" TEXT,
    "experience_years" SMALLINT,
    "streams" TEXT[],
    "languages" TEXT[],
    "organisation" TEXT,
    "students_per_year" INTEGER,
    "universities_worked_with" TEXT,
    "linkedin_url" TEXT,
    "availability" TEXT,
    "consent_text_id" UUID NOT NULL,
    "consent_at" TIMESTAMPTZ(6) NOT NULL,
    "status" "partner_application_status" NOT NULL DEFAULT 'new',
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "rejection_reason" TEXT,
    "admin_notes" TEXT,
    "documents_verified" BOOLEAN NOT NULL DEFAULT false,
    "documents_verified_by" UUID,
    "documents_verified_at" TIMESTAMPTZ(6),
    "user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "languageCode" VARCHAR(10),

    CONSTRAINT "partner_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partner_profiles" (
    "user_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "application_id" UUID,
    "languages" TEXT[],
    "suspended_at" TIMESTAMPTZ(6),
    "suspended_reason" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "partner_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "lead_assignments" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "partner_id" UUID NOT NULL,
    "assigned_by" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unassigned_at" TIMESTAMPTZ(6),
    "reason" TEXT,

    CONSTRAINT "lead_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lead_contact_events" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "partner_id" UUID NOT NULL,
    "channel" "contact_channel" NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_contact_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "partner_applications_user_id_key" ON "partner_applications"("user_id");

-- CreateIndex
CREATE INDEX "partner_applications_status_created_at_idx" ON "partner_applications"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "partner_profiles_code_key" ON "partner_profiles"("code");

-- CreateIndex
CREATE UNIQUE INDEX "partner_profiles_application_id_key" ON "partner_profiles"("application_id");

-- CreateIndex
CREATE INDEX "lead_assignments_lead_id_assigned_at_idx" ON "lead_assignments"("lead_id", "assigned_at");

-- CreateIndex
CREATE INDEX "lead_assignments_partner_id_unassigned_at_idx" ON "lead_assignments"("partner_id", "unassigned_at");

-- CreateIndex
CREATE INDEX "lead_contact_events_partner_id_created_at_idx" ON "lead_contact_events"("partner_id", "created_at");

-- CreateIndex
CREATE INDEX "lead_contact_events_lead_id_created_at_idx" ON "lead_contact_events"("lead_id", "created_at");

-- AddForeignKey
ALTER TABLE "partner_applications" ADD CONSTRAINT "partner_applications_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "states"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_applications" ADD CONSTRAINT "partner_applications_consent_text_id_fkey" FOREIGN KEY ("consent_text_id") REFERENCES "consent_texts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_applications" ADD CONSTRAINT "partner_applications_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_applications" ADD CONSTRAINT "partner_applications_documents_verified_by_fkey" FOREIGN KEY ("documents_verified_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_applications" ADD CONSTRAINT "partner_applications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_applications" ADD CONSTRAINT "partner_applications_languageCode_fkey" FOREIGN KEY ("languageCode") REFERENCES "languages"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_profiles" ADD CONSTRAINT "partner_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_profiles" ADD CONSTRAINT "partner_profiles_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "partner_applications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_assignments" ADD CONSTRAINT "lead_assignments_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_assignments" ADD CONSTRAINT "lead_assignments_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_assignments" ADD CONSTRAINT "lead_assignments_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_contact_events" ADD CONSTRAINT "lead_contact_events_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_contact_events" ADD CONSTRAINT "lead_contact_events_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- =============================================================================
-- Rules the database enforces itself (docs/04-database-design.md section 4).
-- =============================================================================

-- Partner codes (PT-012) come from a sequence, like lead codes.
CREATE SEQUENCE "partner_code_seq" AS bigint START 1;
ALTER TABLE "partner_profiles"
  ALTER COLUMN "code"
  SET DEFAULT ('PT-' || lpad(nextval('partner_code_seq')::text, 3, '0'));

-- An application we can't reply to is no use to anyone.
ALTER TABLE "partner_applications"
  ADD CONSTRAINT "partner_applications_contactable"
  CHECK (
    btrim("name") <> ''
    AND btrim("city") <> ''
    AND "phone" ~ '^[0-9]{8,15}$'
    AND "email" ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  );

ALTER TABLE "partner_applications"
  ADD CONSTRAINT "partner_applications_experience_is_sensible"
  CHECK (
    ("experience_years" IS NULL OR ("experience_years" >= 0 AND "experience_years" <= 60))
    AND ("students_per_year" IS NULL OR "students_per_year" >= 0)
  );

-- An approved application has an account; anything else does not yet.
ALTER TABLE "partner_applications"
  ADD CONSTRAINT "partner_applications_approved_have_accounts"
  CHECK ("status" <> 'approved' OR "user_id" IS NOT NULL);

-- A rejection the applicant can't be told the reason for is not a decision.
ALTER TABLE "partner_applications"
  ADD CONSTRAINT "partner_applications_rejections_have_reasons"
  CHECK ("status" <> 'rejected' OR btrim(coalesce("rejection_reason", '')) <> '');

-- "Documents verified" must say who checked them and when (PRT-13).
ALTER TABLE "partner_applications"
  ADD CONSTRAINT "partner_applications_verification_is_attributed"
  CHECK (
    NOT "documents_verified"
    OR ("documents_verified_by" IS NOT NULL AND "documents_verified_at" IS NOT NULL)
  );

-- One application per email address while it is still being decided.
CREATE UNIQUE INDEX "partner_applications_one_open_per_email"
  ON "partner_applications" (lower("email"))
  WHERE "status" IN ('new', 'on_hold');

-- A suspension always has a time; a reason without one is half a record.
ALTER TABLE "partner_profiles"
  ADD CONSTRAINT "partner_profiles_suspension_has_a_time"
  CHECK ("suspended_reason" IS NULL OR "suspended_at" IS NOT NULL);

-- A lead can't be taken away from a partner before it was given to them.
ALTER TABLE "lead_assignments"
  ADD CONSTRAINT "lead_assignments_end_after_they_start"
  CHECK ("unassigned_at" IS NULL OR "unassigned_at" >= "assigned_at");

-- One live assignment per lead: a student is never being worked by two people.
CREATE UNIQUE INDEX "lead_assignments_one_current_per_lead"
  ON "lead_assignments" ("lead_id")
  WHERE "unassigned_at" IS NULL;
