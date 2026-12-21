-- CreateEnum
CREATE TYPE "ProjectPaymentType" AS ENUM ('ADVANCE', 'FOUNDATION', 'SLAB', 'BRICKWORK', 'PLASTERING', 'FINISHING', 'PROGRESS', 'FINAL', 'OTHER');

-- CreateEnum
CREATE TYPE "ProjectPaymentKind" AS ENUM ('RECEIPT', 'REFUND', 'CREDIT_NOTE', 'RETENTION');

-- CreateEnum
CREATE TYPE "SiteExpenseCategory" AS ENUM ('CONTRACTOR', 'TRANSPORT', 'EQUIPMENT', 'UTILITIES', 'MISC_SITE_EXPENSE');

-- AlterEnum
ALTER TYPE "PaymentMode" ADD VALUE 'OTHER';

-- CreateTable
CREATE TABLE "ProjectPaymentReceipt" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "receiptNumber" TEXT NOT NULL,
    "paymentDate" DATE NOT NULL,
    "projectId" TEXT,
    "siteId" TEXT,
    "serviceBookingId" TEXT,
    "amcContractId" TEXT,
    "customerId" TEXT NOT NULL,
    "paymentKind" "ProjectPaymentKind" NOT NULL DEFAULT 'RECEIPT',
    "paymentType" "ProjectPaymentType" NOT NULL DEFAULT 'PROGRESS',
    "paymentMode" "PaymentMode" NOT NULL DEFAULT 'UPI',
    "amount" DECIMAL(14,2) NOT NULL,
    "retentionAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "transactionReference" TEXT,
    "bankUpiDetails" TEXT,
    "notes" TEXT,
    "receivedById" TEXT NOT NULL,
    "receivedByName" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CONFIRMED',
    "reversedReceiptId" TEXT,
    "reversalReason" TEXT,
    "journalEntryId" TEXT,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectPaymentReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SiteExpense" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "expenseNumber" TEXT NOT NULL,
    "expenseDate" DATE NOT NULL,
    "projectId" TEXT NOT NULL,
    "siteId" TEXT,
    "category" "SiteExpenseCategory" NOT NULL,
    "vendorOrContractorName" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "paymentMode" "PaymentMode" NOT NULL DEFAULT 'BANK',
    "referenceNo" TEXT,
    "status" TEXT NOT NULL DEFAULT 'POSTED',
    "reversalReason" TEXT,
    "journalEntryId" TEXT,
    "createdById" TEXT NOT NULL,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteExpense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProjectPaymentReceipt_companyId_projectId_siteId_idx" ON "ProjectPaymentReceipt"("companyId", "projectId", "siteId");

-- CreateIndex
CREATE INDEX "ProjectPaymentReceipt_companyId_customerId_paymentDate_idx" ON "ProjectPaymentReceipt"("companyId", "customerId", "paymentDate");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectPaymentReceipt_companyId_receiptNumber_key" ON "ProjectPaymentReceipt"("companyId", "receiptNumber");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectPaymentReceipt_companyId_idempotencyKey_key" ON "ProjectPaymentReceipt"("companyId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "SiteExpense_companyId_projectId_siteId_idx" ON "SiteExpense"("companyId", "projectId", "siteId");

-- CreateIndex
CREATE UNIQUE INDEX "SiteExpense_companyId_expenseNumber_key" ON "SiteExpense"("companyId", "expenseNumber");

-- CreateIndex
CREATE UNIQUE INDEX "SiteExpense_companyId_idempotencyKey_key" ON "SiteExpense"("companyId", "idempotencyKey");

-- AddForeignKey
ALTER TABLE "ProjectPaymentReceipt" ADD CONSTRAINT "ProjectPaymentReceipt_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectPaymentReceipt" ADD CONSTRAINT "ProjectPaymentReceipt_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectPaymentReceipt" ADD CONSTRAINT "ProjectPaymentReceipt_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectPaymentReceipt" ADD CONSTRAINT "ProjectPaymentReceipt_serviceBookingId_fkey" FOREIGN KEY ("serviceBookingId") REFERENCES "ServiceBooking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectPaymentReceipt" ADD CONSTRAINT "ProjectPaymentReceipt_amcContractId_fkey" FOREIGN KEY ("amcContractId") REFERENCES "AmcContract"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectPaymentReceipt" ADD CONSTRAINT "ProjectPaymentReceipt_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SiteExpense" ADD CONSTRAINT "SiteExpense_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SiteExpense" ADD CONSTRAINT "SiteExpense_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SiteExpense" ADD CONSTRAINT "SiteExpense_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE SET NULL ON UPDATE CASCADE;
