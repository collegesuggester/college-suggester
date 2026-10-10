-- CreateTable
CREATE TABLE "invoices" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "number" VARCHAR(16) NOT NULL,
    "financial_year" VARCHAR(7) NOT NULL,
    "kind" VARCHAR(20) NOT NULL,
    "issued_at" TIMESTAMPTZ(6) NOT NULL,
    "description" TEXT NOT NULL,
    "seller" JSONB NOT NULL,
    "buyer" JSONB NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "taxable_paise" INTEGER NOT NULL,
    "cgst_paise" INTEGER NOT NULL DEFAULT 0,
    "sgst_paise" INTEGER NOT NULL DEFAULT 0,
    "gst_rate" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_counters" (
    "financial_year" VARCHAR(7) NOT NULL,
    "last_number" INTEGER NOT NULL,

    CONSTRAINT "invoice_counters_pkey" PRIMARY KEY ("financial_year")
);

-- CreateIndex
CREATE UNIQUE INDEX "invoices_order_id_key" ON "invoices"("order_id");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_number_key" ON "invoices"("number");

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Hand-written: the figures on a document always add up.
ALTER TABLE "invoices"
  ADD CONSTRAINT "invoices_kind_known" CHECK ("kind" IN ('receipt', 'tax_invoice')),
  ADD CONSTRAINT "invoices_amounts_add_up"
    CHECK ("taxable_paise" >= 0 AND "cgst_paise" >= 0 AND "sgst_paise" >= 0
           AND "taxable_paise" + "cgst_paise" + "sgst_paise" = "amount_paise"),
  ADD CONSTRAINT "invoices_receipt_has_no_tax"
    CHECK ("kind" = 'tax_invoice' OR ("cgst_paise" = 0 AND "sgst_paise" = 0 AND "gst_rate" = 0));

ALTER TABLE "invoice_counters"
  ADD CONSTRAINT "invoice_counters_positive" CHECK ("last_number" > 0);
