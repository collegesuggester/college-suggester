-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actor_id" UUID,
    "actor_name" TEXT NOT NULL,
    "actor_role" "user_role",
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "entity_label" TEXT,
    "parent_id" TEXT,
    "summary" TEXT NOT NULL,
    "changes" JSONB,
    "ip" VARCHAR(64),

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "audit_logs_at_idx" ON "audit_logs"("at" DESC);
CREATE INDEX "audit_logs_entity_type_entity_id_at_idx" ON "audit_logs"("entity_type", "entity_id", "at" DESC);
CREATE INDEX "audit_logs_parent_id_at_idx" ON "audit_logs"("parent_id", "at" DESC);
CREATE INDEX "audit_logs_actor_id_at_idx" ON "audit_logs"("actor_id", "at" DESC);
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action");

-- Hand-written: the shape of an action name, and a readable summary.
ALTER TABLE "audit_logs"
  ADD CONSTRAINT "audit_logs_action_shape" CHECK ("action" ~ '^[a-z_]+\.[a-z_]+$'),
  ADD CONSTRAINT "audit_logs_summary_not_blank" CHECK (length(btrim("summary")) > 0);

-- Hand-written: append-only. History can be added to, never rewritten.
-- (TRUNCATE is left to the database owner, for a deliberate retention purge.)
CREATE FUNCTION "audit_logs_append_only"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only: % is not allowed', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER "audit_logs_no_update_or_delete"
  BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION "audit_logs_append_only"();
