-- CreateEnum
CREATE TYPE "ServiceQuotationStatus" AS ENUM ('DRAFT', 'SENT', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "DocumentActionType" AS ENUM ('PREVIEW', 'PRINT', 'DOWNLOAD_PDF');

-- AlterEnum
ALTER TYPE "ServiceInvoiceStatus" ADD VALUE 'CANCELLED';

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "bankAccountNo" TEXT,
ADD COLUMN     "bankIfsc" TEXT,
ADD COLUMN     "bankName" TEXT,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "invoicePrefix" TEXT NOT NULL DEFAULT 'INV',
ADD COLUMN     "logoUrl" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "upiId" TEXT;

-- AlterTable
ALTER TABLE "ServiceBooking" ADD COLUMN     "additionalCharge" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "additionalWorkApproved" TEXT,
ADD COLUMN     "adminApproved" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "adminApprovedAt" TIMESTAMP(3),
ADD COLUMN     "advanceReceived" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "afterPhotos" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "assignedAt" TIMESTAMP(3),
ADD COLUMN     "beforePhotos" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "checkInAt" TIMESTAMP(3),
ADD COLUMN     "checkOutAt" TIMESTAMP(3),
ADD COLUMN     "customerComplaint" TEXT,
ADD COLUMN     "customerConfirmed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "customerRemarks" TEXT,
ADD COLUMN     "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "inspectionFindings" TEXT,
ADD COLUMN     "jobCode" TEXT,
ADD COLUMN     "priority" TEXT NOT NULL DEFAULT 'NORMAL',
ADD COLUMN     "technicianRemarks" TEXT,
ADD COLUMN     "transportCharge" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "visitingCharge" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "workPerformed" TEXT;

-- AlterTable
ALTER TABLE "ServiceInvoice" ADD COLUMN     "cancelReason" TEXT,
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "sacCode" TEXT DEFAULT '9954';

-- CreateTable
CREATE TABLE "ServiceQuotation" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "quotationNumber" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "quotationDate" DATE NOT NULL,
    "validUntil" DATE,
    "status" "ServiceQuotationStatus" NOT NULL DEFAULT 'DRAFT',
    "approvedAt" TIMESTAMP(3),
    "approvedByCustomerName" TEXT,
    "visitingCharge" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "labourCharge" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "materialCharge" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "transportCharge" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "additionalCharge" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "gstRate" DECIMAL(5,2) NOT NULL DEFAULT 18,
    "subtotal" DECIMAL(14,2) NOT NULL,
    "cgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "sgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "igstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL,
    "items" JSONB NOT NULL DEFAULT '[]',
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceQuotation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentAccessLog" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "documentType" TEXT NOT NULL,
    "action" "DocumentActionType" NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentAccessLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ServiceQuotation_companyId_bookingId_idx" ON "ServiceQuotation"("companyId", "bookingId");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceQuotation_companyId_quotationNumber_key" ON "ServiceQuotation"("companyId", "quotationNumber");

-- CreateIndex
CREATE INDEX "DocumentAccessLog_companyId_entityType_entityId_idx" ON "DocumentAccessLog"("companyId", "entityType", "entityId");

-- CreateIndex
CREATE INDEX "DocumentAccessLog_companyId_createdAt_idx" ON "DocumentAccessLog"("companyId", "createdAt");

-- AddForeignKey
ALTER TABLE "ServiceQuotation" ADD CONSTRAINT "ServiceQuotation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceQuotation" ADD CONSTRAINT "ServiceQuotation_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "ServiceBooking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceQuotation" ADD CONSTRAINT "ServiceQuotation_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentAccessLog" ADD CONSTRAINT "DocumentAccessLog_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
