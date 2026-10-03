-- CreateTable
CREATE TABLE "shortlists" (
    "id" UUID NOT NULL,
    "student_user_id" UUID NOT NULL,
    "university_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shortlists_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "shortlists_university_id_idx" ON "shortlists"("university_id");

-- CreateIndex
CREATE UNIQUE INDEX "shortlists_student_user_id_university_id_key" ON "shortlists"("student_user_id", "university_id");

-- AddForeignKey
ALTER TABLE "shortlists" ADD CONSTRAINT "shortlists_student_user_id_fkey" FOREIGN KEY ("student_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shortlists" ADD CONSTRAINT "shortlists_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "universities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

