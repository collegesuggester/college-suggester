-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "class10_percentage" DECIMAL(5,2),
ADD COLUMN     "class12_board" VARCHAR(20),
ADD COLUMN     "class12_stream" VARCHAR(20),
ADD COLUMN     "entrance_rank" INTEGER,
ADD COLUMN     "passing_year" SMALLINT;


-- Hand-written: only the values the student's form offers.
ALTER TABLE "leads"
  ADD CONSTRAINT "leads_class10_percentage_range"
    CHECK ("class10_percentage" IS NULL OR "class10_percentage" BETWEEN 0 AND 100),
  ADD CONSTRAINT "leads_class12_stream_known"
    CHECK ("class12_stream" IS NULL OR "class12_stream" IN ('pcm', 'pcb', 'pcmb', 'commerce', 'arts', 'other')),
  ADD CONSTRAINT "leads_class12_board_known"
    CHECK ("class12_board" IS NULL OR "class12_board" IN ('cbse', 'icse', 'state', 'other')),
  ADD CONSTRAINT "leads_passing_year_range"
    CHECK ("passing_year" IS NULL OR "passing_year" BETWEEN 1990 AND 2100),
  ADD CONSTRAINT "leads_entrance_rank_positive"
    CHECK ("entrance_rank" IS NULL OR "entrance_rank" > 0);
