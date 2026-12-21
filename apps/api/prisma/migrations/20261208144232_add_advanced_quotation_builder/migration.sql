-- CreateEnum
CREATE TYPE "BusinessDivision" AS ENUM ('HANDYMAN', 'NEW_CONSTRUCTION', 'RENOVATION');

-- CreateEnum
CREATE TYPE "QuotationDocMode" AS ENUM ('ESTIMATE', 'QUOTATION');

-- CreateEnum
CREATE TYPE "QuotationLifecycleStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'APPROVED_INTERNALLY', 'SENT', 'VIEWED', 'UNDER_NEGOTIATION', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'REVISED');

-- CreateEnum
CREATE TYPE "QuotationPricingFormat" AS ENUM ('DETAILED', 'SUMMARY', 'ITEM_WISE', 'LABOUR_ONLY', 'MATERIAL_ONLY', 'LUMP_SUM');

-- CreateEnum
CREATE TYPE "TaxMode" AS ENUM ('EXCLUSIVE', 'INCLUSIVE');

-- CreateEnum
CREATE TYPE "DiscountType" AS ENUM ('FIXED', 'PERCENT');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "CustomerType" ADD VALUE 'INDIVIDUAL';
ALTER TYPE "CustomerType" ADD VALUE 'COMPANY';

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "defaultGstRate" DECIMAL(5,2) NOT NULL DEFAULT 18,
ADD COLUMN     "defaultQuotationTerms" TEXT,
ADD COLUMN     "quotationPrefix" TEXT NOT NULL DEFAULT 'QTN';

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "additionalAddresses" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "additionalContacts" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "billingAddress" TEXT,
ADD COLUMN     "companyName" TEXT,
ADD COLUMN     "contactPerson" TEXT,
ADD COLUMN     "country" TEXT DEFAULT 'India',
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "pan" TEXT,
ADD COLUMN     "pinCode" TEXT,
ADD COLUMN     "siteAddress" TEXT,
ADD COLUMN     "whatsappPhone" TEXT;

-- CreateTable
CREATE TABLE "Quotation" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "quotationNumber" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL DEFAULT 1,
    "parentQuotationId" TEXT,
    "docMode" "QuotationDocMode" NOT NULL DEFAULT 'QUOTATION',
    "division" "BusinessDivision" NOT NULL,
    "status" "QuotationLifecycleStatus" NOT NULL DEFAULT 'DRAFT',
    "quotationDate" DATE NOT NULL,
    "validUntil" DATE,
    "referenceNumber" TEXT,
    "preparedById" TEXT NOT NULL,
    "salespersonId" TEXT,
    "customerId" TEXT NOT NULL,
    "customerSnapshot" JSONB NOT NULL DEFAULT '{}',
    "projectName" TEXT NOT NULL,
    "projectLocation" TEXT,
    "customerReference" TEXT,
    "subject" TEXT,
    "description" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "pricingFormat" "QuotationPricingFormat" NOT NULL DEFAULT 'DETAILED',
    "divisionDetails" JSONB NOT NULL DEFAULT '{}',
    "taxMode" "TaxMode" NOT NULL DEFAULT 'EXCLUSIVE',
    "gstRate" DECIMAL(5,2) NOT NULL DEFAULT 18,
    "roundOffEnabled" BOOLEAN NOT NULL DEFAULT true,
    "roundOffAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "overallDiscountType" "DiscountType" NOT NULL DEFAULT 'FIXED',
    "overallDiscountValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "overallDiscountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalMaterialCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalLabourCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalEquipmentCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "transportationCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "otherCharges" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "subtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "itemDiscountTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "taxableAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "cgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "sgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "igstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalTax" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "advancePercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "advanceAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "balanceAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paymentSchedule" JSONB NOT NULL DEFAULT '[]',
    "internalMaterialCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "internalLabourCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "internalEquipmentCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "internalTransportCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "overheadCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "contingencyCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "estimatedTotalCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "expectedProfitAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "expectedProfitMargin" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "scopeSections" JSONB NOT NULL DEFAULT '{}',
    "customClauses" JSONB NOT NULL DEFAULT '[]',
    "approvalToken" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3),
    "viewedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3),
    "followUpDate" DATE,
    "followUpNotes" TEXT,
    "convertedProjectId" TEXT,
    "convertedBookingId" TEXT,
    "convertedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Quotation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationSection" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "roomName" TEXT,
    "sectionType" TEXT NOT NULL DEFAULT 'WORK',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "subtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuotationSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationItem" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "sectionId" TEXT,
    "srNo" INTEGER NOT NULL DEFAULT 1,
    "workCategory" TEXT NOT NULL,
    "itemCode" TEXT,
    "description" TEXT NOT NULL,
    "specifications" TEXT,
    "brandMaterial" TEXT,
    "sizeDimensions" TEXT,
    "unit" TEXT NOT NULL DEFAULT 'Nos.',
    "customUnit" TEXT,
    "quantity" DECIMAL(14,3) NOT NULL,
    "materialRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "labourRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "equipmentRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "unitRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "lineTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discountType" "DiscountType" NOT NULL DEFAULT 'FIXED',
    "discountValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "taxRate" DECIMAL(5,2),
    "taxAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "finalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "internalMaterialCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "internalLabourCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "internalEquipmentCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "warrantyText" TEXT,
    "existingCondition" TEXT,
    "proposedWork" TEXT,
    "colorFinish" TEXT,
    "notes" TEXT,
    "materialId" TEXT,
    "sourceBoqRef" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuotationItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationVersion" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "quotationNumber" TEXT NOT NULL,
    "revisionReason" TEXT NOT NULL,
    "previousAmount" DECIMAL(14,2) NOT NULL,
    "revisedAmount" DECIMAL(14,2) NOT NULL,
    "diffSummary" JSONB NOT NULL DEFAULT '{}',
    "snapshot" JSONB NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuotationVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationTerm" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "quotationId" TEXT,
    "templateName" TEXT,
    "sectionKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "isCustom" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuotationTerm_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationAttachment" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'OTHER',
    "title" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileDataUrl" TEXT NOT NULL,
    "includeInPdf" BOOLEAN NOT NULL DEFAULT true,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuotationAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationApproval" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "decision" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerEmail" TEXT,
    "comments" TEXT,
    "signatureData" TEXT,
    "ipAddress" TEXT,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuotationApproval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationActivityLog" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actorName" TEXT,
    "action" TEXT NOT NULL,
    "details" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuotationActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationTemplate" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "division" "BusinessDivision" NOT NULL,
    "templateType" TEXT NOT NULL DEFAULT 'FULL_QUOTATION',
    "category" TEXT,
    "payload" JSONB NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuotationTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Quotation_approvalToken_key" ON "Quotation"("approvalToken");

-- CreateIndex
CREATE INDEX "Quotation_companyId_division_status_idx" ON "Quotation"("companyId", "division", "status");

-- CreateIndex
CREATE INDEX "Quotation_companyId_customerId_idx" ON "Quotation"("companyId", "customerId");

-- CreateIndex
CREATE INDEX "Quotation_companyId_quotationDate_idx" ON "Quotation"("companyId", "quotationDate");

-- CreateIndex
CREATE UNIQUE INDEX "Quotation_companyId_quotationNumber_key" ON "Quotation"("companyId", "quotationNumber");

-- CreateIndex
CREATE INDEX "QuotationSection_companyId_quotationId_idx" ON "QuotationSection"("companyId", "quotationId");

-- CreateIndex
CREATE INDEX "QuotationItem_companyId_quotationId_idx" ON "QuotationItem"("companyId", "quotationId");

-- CreateIndex
CREATE INDEX "QuotationVersion_companyId_quotationId_idx" ON "QuotationVersion"("companyId", "quotationId");

-- CreateIndex
CREATE INDEX "QuotationTerm_companyId_quotationId_idx" ON "QuotationTerm"("companyId", "quotationId");

-- CreateIndex
CREATE INDEX "QuotationAttachment_companyId_quotationId_idx" ON "QuotationAttachment"("companyId", "quotationId");

-- CreateIndex
CREATE INDEX "QuotationApproval_companyId_quotationId_idx" ON "QuotationApproval"("companyId", "quotationId");

-- CreateIndex
CREATE INDEX "QuotationActivityLog_companyId_quotationId_idx" ON "QuotationActivityLog"("companyId", "quotationId");

-- CreateIndex
CREATE INDEX "QuotationTemplate_companyId_division_templateType_idx" ON "QuotationTemplate"("companyId", "division", "templateType");

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_preparedById_fkey" FOREIGN KEY ("preparedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_salespersonId_fkey" FOREIGN KEY ("salespersonId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_convertedProjectId_fkey" FOREIGN KEY ("convertedProjectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_convertedBookingId_fkey" FOREIGN KEY ("convertedBookingId") REFERENCES "ServiceBooking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationSection" ADD CONSTRAINT "QuotationSection_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationSection" ADD CONSTRAINT "QuotationSection_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationItem" ADD CONSTRAINT "QuotationItem_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationItem" ADD CONSTRAINT "QuotationItem_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationItem" ADD CONSTRAINT "QuotationItem_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "QuotationSection"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationVersion" ADD CONSTRAINT "QuotationVersion_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationVersion" ADD CONSTRAINT "QuotationVersion_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationTerm" ADD CONSTRAINT "QuotationTerm_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationTerm" ADD CONSTRAINT "QuotationTerm_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationAttachment" ADD CONSTRAINT "QuotationAttachment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationAttachment" ADD CONSTRAINT "QuotationAttachment_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationApproval" ADD CONSTRAINT "QuotationApproval_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationApproval" ADD CONSTRAINT "QuotationApproval_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationActivityLog" ADD CONSTRAINT "QuotationActivityLog_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationActivityLog" ADD CONSTRAINT "QuotationActivityLog_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationTemplate" ADD CONSTRAINT "QuotationTemplate_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
