-- CreateTable
CREATE TABLE "scheduled_runs" (
    "id" UUID NOT NULL,
    "job" VARCHAR(40) NOT NULL,
    "day" VARCHAR(10) NOT NULL,
    "summary" JSONB,
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ(6),

    CONSTRAINT "scheduled_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "scheduled_runs_job_day_key" ON "scheduled_runs"("job", "day");

