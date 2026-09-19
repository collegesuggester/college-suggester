-- CreateEnum
CREATE TYPE "catalogue_import_status" AS ENUM ('previewed', 'applied', 'discarded');

-- CreateTable
CREATE TABLE "catalogue_imports" (
    "id" UUID NOT NULL,
    "file_name" TEXT NOT NULL,
    "status" "catalogue_import_status" NOT NULL DEFAULT 'previewed',
    "plan" JSONB NOT NULL,
    "issues" JSONB NOT NULL,
    "summary" JSONB NOT NULL,
    "created_by" UUID NOT NULL,
    "applied_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "catalogue_imports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "catalogue_imports_created_at_idx" ON "catalogue_imports"("created_at");

-- AddForeignKey
ALTER TABLE "catalogue_imports" ADD CONSTRAINT "catalogue_imports_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- "Applied" and the time it was applied always go together.
ALTER TABLE "catalogue_imports"
  ADD CONSTRAINT "catalogue_imports_applied_has_time"
  CHECK (("status" = 'applied') = ("applied_at" IS NOT NULL));
