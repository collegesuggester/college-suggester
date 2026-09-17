-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('super_admin', 'admin', 'content_editor', 'partner', 'student');

-- CreateEnum
CREATE TYPE "user_status" AS ENUM ('active', 'suspended');

-- AlterTable
ALTER TABLE "lead_activities" ADD COLUMN     "actor_user_id" UUID;

-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "added_by_user_id" UUID,
ADD COLUMN     "assigned_at" TIMESTAMPTZ(6),
ADD COLUMN     "assigned_partner_id" UUID,
ADD COLUMN     "partner_seen_at" TIMESTAMPTZ(6),
ADD COLUMN     "student_user_id" UUID;

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "role" "user_role" NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "phone_verified_at" TIMESTAMPTZ(6),
    "password_hash" TEXT,
    "must_change_password" BOOLEAN NOT NULL DEFAULT false,
    "preferred_locale" VARCHAR(10) NOT NULL DEFAULT 'en',
    "status" "user_status" NOT NULL DEFAULT 'active',
    "last_login_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "last_seen_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE INDEX "users_role_status_idx" ON "users"("role", "status");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "leads_student_user_id_key" ON "leads"("student_user_id");

-- CreateIndex
CREATE INDEX "leads_assigned_partner_id_status_idx" ON "leads"("assigned_partner_id", "status");

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_assigned_partner_id_fkey" FOREIGN KEY ("assigned_partner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_added_by_user_id_fkey" FOREIGN KEY ("added_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_student_user_id_fkey" FOREIGN KEY ("student_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_activities" ADD CONSTRAINT "lead_activities_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_preferred_locale_fkey" FOREIGN KEY ("preferred_locale") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- =============================================================================
-- Rules the database enforces itself (docs/04-database-design.md section 4).
-- =============================================================================

-- Staff and partners sign in with an email and a password; students sign in
-- with an OTP on their phone. Neither kind can exist half-formed.
ALTER TABLE "users"
  ADD CONSTRAINT "users_staff_sign_in_with_email_and_password"
  CHECK (
    "role" = 'student'
    OR ("email" IS NOT NULL AND "password_hash" IS NOT NULL)
  );

ALTER TABLE "users"
  ADD CONSTRAINT "users_students_sign_in_with_a_phone"
  CHECK ("role" <> 'student' OR "phone" IS NOT NULL);

ALTER TABLE "users"
  ADD CONSTRAINT "users_name_not_blank"
  CHECK (btrim("name") <> '');

ALTER TABLE "users"
  ADD CONSTRAINT "users_email_shape"
  CHECK ("email" IS NULL OR "email" ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$');

ALTER TABLE "users"
  ADD CONSTRAINT "users_phone_digits_only"
  CHECK ("phone" IS NULL OR "phone" ~ '^[0-9]{8,15}$');

-- An email address is one account, however it was typed.
CREATE UNIQUE INDEX "users_email_lower_key" ON "users" (lower("email"))
  WHERE "email" IS NOT NULL;

-- A session that expires before it starts would never be usable.
ALTER TABLE "sessions"
  ADD CONSTRAINT "sessions_expire_after_they_start"
  CHECK ("expires_at" > "created_at");

-- "Assigned to nobody at no time", or both together — never half of an
-- assignment, which is what makes a lead look assigned when it isn't.
ALTER TABLE "leads"
  ADD CONSTRAINT "leads_assignment_is_complete"
  CHECK (
    ("assigned_partner_id" IS NULL AND "assigned_at" IS NULL)
    OR ("assigned_partner_id" IS NOT NULL AND "assigned_at" IS NOT NULL)
  );

-- A partner can only have seen a lead that was assigned to them.
ALTER TABLE "leads"
  ADD CONSTRAINT "leads_seen_only_when_assigned"
  CHECK ("partner_seen_at" IS NULL OR "assigned_partner_id" IS NOT NULL);
