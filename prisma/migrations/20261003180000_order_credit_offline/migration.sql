-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "credited_partner_id" UUID,
ADD COLUMN     "recorded_by_id" UUID;

-- CreateIndex
CREATE INDEX "orders_credited_partner_id_paid_at_idx" ON "orders"("credited_partner_id", "paid_at");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_credited_partner_id_fkey" FOREIGN KEY ("credited_partner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Hand-written: only an offline payment has a recorder (it may become empty
-- if that admin's account is ever removed, so "required" is the app's rule).
ALTER TABLE "orders"
  ADD CONSTRAINT "orders_recorder_only_offline"
  CHECK ("gateway" = 'offline' OR "recorded_by_id" IS NULL);
