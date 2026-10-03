-- Hand-written: question codes (TK-000012) come from a sequence, like lead
-- codes, so two questions asked at once never share one.
CREATE SEQUENCE "ticket_code_seq" AS bigint START 1;

-- CreateEnum
CREATE TYPE "ticket_status" AS ENUM ('open', 'answered', 'closed');

-- CreateTable
CREATE TABLE "support_tickets" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL DEFAULT ('TK-'::text || lpad((nextval('ticket_code_seq'::regclass))::text, 6, '0'::text)),
    "student_user_id" UUID NOT NULL,
    "subject" VARCHAR(120) NOT NULL,
    "status" "ticket_status" NOT NULL DEFAULT 'open',
    "last_message_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_messages" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "author_id" UUID,
    "author_role" "user_role" NOT NULL,
    "author_name" VARCHAR(120) NOT NULL,
    "body" VARCHAR(2000) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "support_tickets_code_key" ON "support_tickets"("code");

-- CreateIndex
CREATE INDEX "support_tickets_student_user_id_last_message_at_idx" ON "support_tickets"("student_user_id", "last_message_at" DESC);

-- CreateIndex
CREATE INDEX "support_tickets_status_last_message_at_idx" ON "support_tickets"("status", "last_message_at" DESC);

-- CreateIndex
CREATE INDEX "ticket_messages_ticket_id_created_at_idx" ON "ticket_messages"("ticket_id", "created_at");

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_student_user_id_fkey" FOREIGN KEY ("student_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_messages" ADD CONSTRAINT "ticket_messages_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_messages" ADD CONSTRAINT "ticket_messages_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


ALTER SEQUENCE "ticket_code_seq" OWNED BY "support_tickets"."code";

-- Hand-written: no empty subjects or messages.
ALTER TABLE "support_tickets"
  ADD CONSTRAINT "support_tickets_subject_not_blank" CHECK (btrim("subject") <> '');
ALTER TABLE "ticket_messages"
  ADD CONSTRAINT "ticket_messages_body_not_blank" CHECK (btrim("body") <> '');
