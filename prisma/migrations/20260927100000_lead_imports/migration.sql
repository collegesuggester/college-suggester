-- CreateEnum
CREATE TYPE "lead_import_status" AS ENUM ('previewed', 'applied', 'discarded');

-- CreateTable
CREATE TABLE "lead_imports" (
    "id" UUID NOT NULL,
    "file_name" TEXT NOT NULL,
    "status" "lead_import_status" NOT NULL DEFAULT 'previewed',
    "headers" JSONB NOT NULL,
    "rows" JSONB NOT NULL,
    "mapping" JSONB NOT NULL,
    "options" JSONB NOT NULL,
    "summary" JSONB NOT NULL,
    "created_by" UUID NOT NULL,
    "applied_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_imports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lead_imports_created_at_idx" ON "lead_imports"("created_at");

-- AddForeignKey
ALTER TABLE "lead_imports" ADD CONSTRAINT "lead_imports_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- "Applied" and the time it was applied always go together.
ALTER TABLE "lead_imports"
  ADD CONSTRAINT "lead_imports_applied_has_time"
  CHECK (("status" = 'applied') = ("applied_at" IS NOT NULL));
