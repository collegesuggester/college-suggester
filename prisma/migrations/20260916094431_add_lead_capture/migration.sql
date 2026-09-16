-- CreateEnum
CREATE TYPE "lead_status" AS ENUM ('new', 'contacted', 'interested', 'follow_up', 'subscription_purchased', 'admission_processing', 'admission_completed', 'not_interested');

-- CreateEnum
CREATE TYPE "lead_origin" AS ENUM ('website_form', 'import', 'partner_added', 'admin_added', 'meta_lead_ads');

-- CreateEnum
CREATE TYPE "source_channel" AS ENUM ('google', 'instagram', 'facebook', 'youtube', 'organic', 'referral', 'walk_in', 'phone_call', 'partner', 'direct', 'other');

-- CreateEnum
CREATE TYPE "lead_form_type" AS ENUM ('inquiry', 'college_list', 'plan_interest', 'contact', 'landing_page', 'partner_added', 'admin_added', 'import', 'meta_lead_ads');

-- CreateEnum
CREATE TYPE "lead_activity_type" AS ENUM ('status_change', 'remark', 'follow_up_set', 'assigned', 'reassigned', 'enquired_again', 'verified_number', 'duplicate_blocked');

-- CreateEnum
CREATE TYPE "consent_purpose" AS ENUM ('lead_form', 'partner_application', 'partner_added_student', 'admin_import', 'student_signup');

-- CreateTable
CREATE TABLE "consent_texts" (
    "id" UUID NOT NULL,
    "purpose" "consent_purpose" NOT NULL,
    "locale" VARCHAR(10) NOT NULL,
    "version" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "is_current" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consent_texts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leads" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "whatsapp_phone" TEXT,
    "email" TEXT,
    "class_qualification" TEXT,
    "preferred_course_id" UUID,
    "preferred_course_text" TEXT,
    "preferred_state_id" UUID,
    "preferred_city_text" TEXT,
    "percentage" DECIMAL(5,2),
    "entrance_exam" TEXT,
    "budget_min" INTEGER,
    "budget_max" INTEGER,
    "status" "lead_status" NOT NULL DEFAULT 'new',
    "next_follow_up_at" TIMESTAMPTZ(6),
    "last_remark" TEXT,
    "origin" "lead_origin" NOT NULL,
    "source_channel" "source_channel" NOT NULL DEFAULT 'direct',
    "campaign" TEXT,
    "first_source_page" TEXT,
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "utm_term" TEXT,
    "utm_content" TEXT,
    "gclid" TEXT,
    "fbclid" TEXT,
    "referrer" TEXT,
    "phone_verified" BOOLEAN NOT NULL DEFAULT false,
    "enquiry_count" INTEGER NOT NULL DEFAULT 1,
    "last_enquired_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "locale" VARCHAR(10) NOT NULL,
    "consent_text_id" UUID NOT NULL,
    "consent_at" TIMESTAMPTZ(6) NOT NULL,
    "archived_at" TIMESTAMPTZ(6),
    "anonymised_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lead_enquiries" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "form_type" "lead_form_type" NOT NULL,
    "payload" JSONB NOT NULL,
    "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source_page" TEXT,
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "utm_term" TEXT,
    "utm_content" TEXT,
    "gclid" TEXT,
    "fbclid" TEXT,
    "referrer" TEXT,
    "locale" VARCHAR(10) NOT NULL,
    "plan_id" UUID,
    "landing_page_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_enquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lead_activities" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "type" "lead_activity_type" NOT NULL,
    "from_status" "lead_status",
    "to_status" "lead_status",
    "note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_activities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "consent_texts_purpose_locale_is_current_idx" ON "consent_texts"("purpose", "locale", "is_current");

-- CreateIndex
CREATE UNIQUE INDEX "consent_texts_purpose_locale_version_key" ON "consent_texts"("purpose", "locale", "version");

-- CreateIndex
CREATE UNIQUE INDEX "leads_code_key" ON "leads"("code");

-- CreateIndex
CREATE UNIQUE INDEX "leads_phone_key" ON "leads"("phone");

-- CreateIndex
CREATE INDEX "leads_status_created_at_idx" ON "leads"("status", "created_at");

-- CreateIndex
CREATE INDEX "leads_source_channel_created_at_idx" ON "leads"("source_channel", "created_at");

-- CreateIndex
CREATE INDEX "leads_last_enquired_at_idx" ON "leads"("last_enquired_at");

-- CreateIndex
CREATE INDEX "lead_enquiries_lead_id_occurred_at_idx" ON "lead_enquiries"("lead_id", "occurred_at");

-- CreateIndex
CREATE INDEX "lead_enquiries_form_type_occurred_at_idx" ON "lead_enquiries"("form_type", "occurred_at");

-- CreateIndex
CREATE INDEX "lead_activities_lead_id_created_at_idx" ON "lead_activities"("lead_id", "created_at");

-- AddForeignKey
ALTER TABLE "consent_texts" ADD CONSTRAINT "consent_texts_locale_fkey" FOREIGN KEY ("locale") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_preferred_course_id_fkey" FOREIGN KEY ("preferred_course_id") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_preferred_state_id_fkey" FOREIGN KEY ("preferred_state_id") REFERENCES "states"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_locale_fkey" FOREIGN KEY ("locale") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_consent_text_id_fkey" FOREIGN KEY ("consent_text_id") REFERENCES "consent_texts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_enquiries" ADD CONSTRAINT "lead_enquiries_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_enquiries" ADD CONSTRAINT "lead_enquiries_locale_fkey" FOREIGN KEY ("locale") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_enquiries" ADD CONSTRAINT "lead_enquiries_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_enquiries" ADD CONSTRAINT "lead_enquiries_landing_page_id_fkey" FOREIGN KEY ("landing_page_id") REFERENCES "landing_pages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_activities" ADD CONSTRAINT "lead_activities_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- =============================================================================
-- Rules the database enforces itself (docs/04-database-design.md section 4).
-- Written by hand: Prisma's schema language can't express CHECK constraints,
-- sequences or partial indexes. Prisma Migrate leaves them alone afterwards.
-- =============================================================================

-- Lead codes (LD-000123) come from a sequence, so two forms submitted in the
-- same moment can never be given the same code.
CREATE SEQUENCE "lead_code_seq" AS bigint START 1;
ALTER TABLE "leads"
  ALTER COLUMN "code"
  SET DEFAULT ('LD-' || lpad(nextval('lead_code_seq')::text, 6, '0'));

-- A lead always has a phone number, unless a deletion request anonymised it.
ALTER TABLE "leads"
  ADD CONSTRAINT "leads_phone_present_unless_anonymised"
  CHECK ("phone" IS NOT NULL OR "anonymised_at" IS NOT NULL);

ALTER TABLE "leads"
  ADD CONSTRAINT "leads_name_present_unless_anonymised"
  CHECK ("anonymised_at" IS NOT NULL OR btrim("name") <> '');

-- Numbers are stored as digits only, with the country code (E.164 without "+").
ALTER TABLE "leads"
  ADD CONSTRAINT "leads_phone_digits_only"
  CHECK ("phone" IS NULL OR "phone" ~ '^[0-9]{8,15}$');

ALTER TABLE "leads"
  ADD CONSTRAINT "leads_whatsapp_digits_only"
  CHECK ("whatsapp_phone" IS NULL OR "whatsapp_phone" ~ '^[0-9]{8,15}$');

ALTER TABLE "leads"
  ADD CONSTRAINT "leads_email_shape"
  CHECK ("email" IS NULL OR "email" ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$');

ALTER TABLE "leads"
  ADD CONSTRAINT "leads_percentage_range"
  CHECK ("percentage" IS NULL OR ("percentage" >= 0 AND "percentage" <= 100));

ALTER TABLE "leads"
  ADD CONSTRAINT "leads_budget_not_negative"
  CHECK (("budget_min" IS NULL OR "budget_min" >= 0) AND ("budget_max" IS NULL OR "budget_max" >= 0));

ALTER TABLE "leads"
  ADD CONSTRAINT "leads_budget_in_order"
  CHECK ("budget_min" IS NULL OR "budget_max" IS NULL OR "budget_max" >= "budget_min");

-- Every lead was created by at least one enquiry.
ALTER TABLE "leads"
  ADD CONSTRAINT "leads_enquiry_count_at_least_one"
  CHECK ("enquiry_count" >= 1);

-- Consent evidence is worthless if the text is empty.
ALTER TABLE "consent_texts"
  ADD CONSTRAINT "consent_texts_text_not_blank"
  CHECK (btrim("text") <> '');

ALTER TABLE "consent_texts"
  ADD CONSTRAINT "consent_texts_version_positive"
  CHECK ("version" >= 1);

-- Exactly one current version of each consent text per purpose and language.
CREATE UNIQUE INDEX "consent_texts_one_current_per_purpose_locale"
  ON "consent_texts" ("purpose", "locale")
  WHERE "is_current";

-- A recorded status change must say what it changed to.
ALTER TABLE "lead_activities"
  ADD CONSTRAINT "lead_activities_status_change_has_target"
  CHECK ("type" <> 'status_change' OR "to_status" IS NOT NULL);
