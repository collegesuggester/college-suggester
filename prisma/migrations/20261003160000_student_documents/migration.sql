-- CreateEnum
CREATE TYPE "document_type" AS ENUM ('marksheet_10', 'marksheet_12', 'id_proof', 'photo', 'other');

-- CreateTable
CREATE TABLE "student_documents" (
    "id" UUID NOT NULL,
    "student_user_id" UUID NOT NULL,
    "type" "document_type" NOT NULL,
    "file_name" VARCHAR(100) NOT NULL,
    "file_path" TEXT NOT NULL,
    "mime" VARCHAR(40) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "verified_at" TIMESTAMPTZ(6),
    "verified_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "student_documents_file_path_key" ON "student_documents"("file_path");

-- CreateIndex
CREATE INDEX "student_documents_student_user_id_created_at_idx" ON "student_documents"("student_user_id", "created_at");

-- AddForeignKey
ALTER TABLE "student_documents" ADD CONSTRAINT "student_documents_student_user_id_fkey" FOREIGN KEY ("student_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_documents" ADD CONSTRAINT "student_documents_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Hand-written: sizes stay within what the app accepts (5 MB), and only our
-- own file paths are ever stored.
ALTER TABLE "student_documents"
  ADD CONSTRAINT "student_documents_size_range" CHECK ("size_bytes" > 0 AND "size_bytes" <= 5242880),
  ADD CONSTRAINT "student_documents_path_shape" CHECK ("file_path" ~ '^documents/[0-9]{4}/[0-9]{2}/[0-9a-f-]{36}\.(pdf|jpg)$');
