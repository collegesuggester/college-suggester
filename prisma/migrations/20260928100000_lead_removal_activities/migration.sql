-- The history records archiving, restoring and erasing a lead (who and when).
ALTER TYPE "lead_activity_type" ADD VALUE 'archived';
ALTER TYPE "lead_activity_type" ADD VALUE 'restored';
ALTER TYPE "lead_activity_type" ADD VALUE 'erased';
