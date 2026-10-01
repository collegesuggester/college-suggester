-- CreateTable
CREATE TABLE "otp_challenges" (
    "id" UUID NOT NULL,
    "phone" VARCHAR(15) NOT NULL,
    "code_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "attempts" SMALLINT NOT NULL DEFAULT 0,
    "consumed_at" TIMESTAMPTZ(6),
    "ip" VARCHAR(64),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "otp_challenges_phone_created_at_idx" ON "otp_challenges"("phone", "created_at" DESC);
CREATE INDEX "otp_challenges_expires_at_idx" ON "otp_challenges"("expires_at");

-- Hand-written: an Indian mobile in the leads' shape, and a sane try count.
ALTER TABLE "otp_challenges"
  ADD CONSTRAINT "otp_challenges_phone_shape" CHECK ("phone" ~ '^91[6-9][0-9]{9}$'),
  ADD CONSTRAINT "otp_challenges_attempts_range" CHECK ("attempts" BETWEEN 0 AND 10);
