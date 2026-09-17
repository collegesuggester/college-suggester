-- DropForeignKey
ALTER TABLE "leads" DROP CONSTRAINT "leads_added_by_user_id_fkey";

-- DropForeignKey
ALTER TABLE "leads" DROP CONSTRAINT "leads_assigned_partner_id_fkey";

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_assigned_partner_id_fkey" FOREIGN KEY ("assigned_partner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_added_by_user_id_fkey" FOREIGN KEY ("added_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

