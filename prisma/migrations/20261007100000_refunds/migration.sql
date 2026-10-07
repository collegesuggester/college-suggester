-- CreateEnum
CREATE TYPE "refund_status" AS ENUM ('pending', 'processed', 'failed');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "refunded_paise" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "refunds" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "status" "refund_status" NOT NULL,
    "method" VARCHAR(20) NOT NULL,
    "gateway_refund_id" TEXT,
    "reason" TEXT NOT NULL,
    "reference" TEXT,
    "failed_reason" TEXT,
    "recorded_by_id" UUID,
    "processed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refunds_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "refunds_gateway_refund_id_key" ON "refunds"("gateway_refund_id");

-- CreateIndex
CREATE INDEX "refunds_order_id_created_at_idx" ON "refunds"("order_id", "created_at");

-- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Hand-written: what the money rules need, kept by the database itself.
ALTER TABLE "orders"
  ADD CONSTRAINT "orders_refunded_within_amount"
  CHECK ("refunded_paise" >= 0 AND "refunded_paise" <= "amount_paise");

ALTER TABLE "refunds"
  ADD CONSTRAINT "refunds_amount_positive" CHECK ("amount_paise" > 0),
  ADD CONSTRAINT "refunds_reason_present" CHECK (length(btrim("reason")) > 0),
  ADD CONSTRAINT "refunds_processed_has_time"
    CHECK ("status" <> 'processed' OR "processed_at" IS NOT NULL);
