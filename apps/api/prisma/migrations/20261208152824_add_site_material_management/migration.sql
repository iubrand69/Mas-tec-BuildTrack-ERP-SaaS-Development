-- CreateEnum
CREATE TYPE "InventoryValuationMethod" AS ENUM ('WEIGHTED_AVERAGE', 'FIFO');

-- CreateEnum
CREATE TYPE "MaterialApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "MaterialWastageReason" AS ENUM ('CUTTING_WASTE', 'BREAKAGE', 'HANDLING_DAMAGE', 'STORAGE_DAMAGE', 'WEATHER_DAMAGE', 'QUALITY_REJECTION', 'THEFT_MISSING', 'OTHER');

-- CreateEnum
CREATE TYPE "MaterialReturnType" AS ENUM ('RETURN_TO_STORE', 'RETURN_TO_SUPPLIER');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "StockMovementType" ADD VALUE 'DIRECT_PURCHASE';
ALTER TYPE "StockMovementType" ADD VALUE 'ADJUSTMENT';

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "inventoryValuationMethod" "InventoryValuationMethod" NOT NULL DEFAULT 'WEIGHTED_AVERAGE';

-- AlterTable
ALTER TABLE "GoodsReceiptItem" ADD COLUMN     "damagedQty" DECIMAL(12,3) NOT NULL DEFAULT 0,
ADD COLUMN     "orderedQty" DECIMAL(12,3) NOT NULL DEFAULT 0,
ADD COLUMN     "receivedQty" DECIMAL(12,3) NOT NULL DEFAULT 0,
ADD COLUMN     "shortageQty" DECIMAL(12,3) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "GoodsReceiptNote" ADD COLUMN     "approvalStatus" "MaterialApprovalStatus" NOT NULL DEFAULT 'APPROVED',
ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "approvedById" TEXT,
ADD COLUMN     "photoUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "MaterialPurchaseInvoice" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "purchaseNumber" TEXT NOT NULL,
    "purchaseDate" DATE NOT NULL,
    "projectId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "purchaseRoute" "PurchaseDestinationType" NOT NULL DEFAULT 'SITE',
    "warehouseId" TEXT NOT NULL,
    "poId" TEXT,
    "invoiceNumber" TEXT,
    "invoiceAttachmentUrl" TEXT,
    "transportCharges" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "loadingUnloading" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "subtotalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "gstAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paymentStatus" TEXT NOT NULL DEFAULT 'UNPAID',
    "paymentMode" "PaymentMode",
    "notes" TEXT,
    "journalEntryId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MaterialPurchaseInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaterialPurchaseItem" (
    "id" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "brand" TEXT,
    "specification" TEXT,
    "quantity" DECIMAL(12,3) NOT NULL,
    "unit" TEXT NOT NULL,
    "purchaseRate" DECIMAL(12,2) NOT NULL,
    "discount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "gstRate" DECIMAL(5,2) NOT NULL DEFAULT 18,
    "gstAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "lineTotal" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "MaterialPurchaseItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierPayment" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "paymentNumber" TEXT NOT NULL,
    "paymentDate" DATE NOT NULL,
    "supplierId" TEXT NOT NULL,
    "purchaseInvoiceId" TEXT,
    "projectId" TEXT,
    "siteId" TEXT,
    "amount" DECIMAL(14,2) NOT NULL,
    "paymentMode" "PaymentMode" NOT NULL DEFAULT 'BANK',
    "referenceNo" TEXT,
    "notes" TEXT,
    "journalEntryId" TEXT,
    "createdById" TEXT NOT NULL,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupplierPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaterialIssue" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "issueNumber" TEXT NOT NULL,
    "issueDate" DATE NOT NULL,
    "projectId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "issuedQty" DECIMAL(12,3) NOT NULL,
    "unit" TEXT NOT NULL,
    "workActivity" TEXT NOT NULL,
    "floorArea" TEXT,
    "issuedTo" TEXT NOT NULL,
    "receivedBy" TEXT,
    "authorizedById" TEXT,
    "approvalStatus" "MaterialApprovalStatus" NOT NULL DEFAULT 'APPROVED',
    "remarks" TEXT,
    "movementId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MaterialIssue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaterialConsumption" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "consumptionNumber" TEXT NOT NULL,
    "consumptionDate" DATE NOT NULL,
    "projectId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "issueId" TEXT,
    "workActivity" TEXT NOT NULL,
    "floorArea" TEXT,
    "consumedQty" DECIMAL(12,3) NOT NULL,
    "unit" TEXT NOT NULL,
    "costPerUnit" DECIMAL(12,2) NOT NULL,
    "totalCost" DECIMAL(14,2) NOT NULL,
    "enteredById" TEXT NOT NULL,
    "approvedById" TEXT,
    "approvalStatus" "MaterialApprovalStatus" NOT NULL DEFAULT 'APPROVED',
    "movementId" TEXT,
    "journalEntryId" TEXT,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MaterialConsumption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaterialReturn" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "returnNumber" TEXT NOT NULL,
    "returnType" "MaterialReturnType" NOT NULL,
    "returnDate" DATE NOT NULL,
    "projectId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "supplierId" TEXT,
    "returnQty" DECIMAL(12,3) NOT NULL,
    "unitCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "totalValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "condition" TEXT,
    "reason" TEXT NOT NULL,
    "creditNoteNumber" TEXT,
    "refundAdjustment" TEXT,
    "returnedBy" TEXT NOT NULL,
    "receivedBy" TEXT,
    "approvalStatus" "MaterialApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "movementId" TEXT,
    "journalEntryId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MaterialReturn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaterialWastage" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "wastageNumber" TEXT NOT NULL,
    "wastageDate" DATE NOT NULL,
    "projectId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "workActivity" TEXT NOT NULL,
    "wastageQty" DECIMAL(12,3) NOT NULL,
    "unit" TEXT NOT NULL,
    "costPerUnit" DECIMAL(12,2) NOT NULL,
    "totalWastageCost" DECIMAL(14,2) NOT NULL,
    "reason" "MaterialWastageReason" NOT NULL,
    "deductFromStoreStock" BOOLEAN NOT NULL DEFAULT true,
    "photoUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "notes" TEXT,
    "reportedById" TEXT NOT NULL,
    "approvedById" TEXT,
    "approvalStatus" "MaterialApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "approvedAt" TIMESTAMP(3),
    "movementId" TEXT,
    "journalEntryId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MaterialWastage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaterialStockAdjustment" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "adjustmentNumber" TEXT NOT NULL,
    "adjustmentDate" DATE NOT NULL,
    "projectId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "quantityDelta" DECIMAL(12,3) NOT NULL,
    "reason" TEXT NOT NULL,
    "approvalStatus" "MaterialApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "movementId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MaterialStockAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SiteMaterialConfig" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "reorderLevel" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "budgetAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteMaterialConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MaterialPurchaseInvoice_companyId_projectId_siteId_idx" ON "MaterialPurchaseInvoice"("companyId", "projectId", "siteId");

-- CreateIndex
CREATE UNIQUE INDEX "MaterialPurchaseInvoice_companyId_purchaseNumber_key" ON "MaterialPurchaseInvoice"("companyId", "purchaseNumber");

-- CreateIndex
CREATE INDEX "SupplierPayment_companyId_supplierId_siteId_idx" ON "SupplierPayment"("companyId", "supplierId", "siteId");

-- CreateIndex
CREATE UNIQUE INDEX "SupplierPayment_companyId_paymentNumber_key" ON "SupplierPayment"("companyId", "paymentNumber");

-- CreateIndex
CREATE UNIQUE INDEX "SupplierPayment_companyId_idempotencyKey_key" ON "SupplierPayment"("companyId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "MaterialIssue_companyId_siteId_materialId_idx" ON "MaterialIssue"("companyId", "siteId", "materialId");

-- CreateIndex
CREATE UNIQUE INDEX "MaterialIssue_companyId_issueNumber_key" ON "MaterialIssue"("companyId", "issueNumber");

-- CreateIndex
CREATE INDEX "MaterialConsumption_companyId_siteId_materialId_idx" ON "MaterialConsumption"("companyId", "siteId", "materialId");

-- CreateIndex
CREATE UNIQUE INDEX "MaterialConsumption_companyId_consumptionNumber_key" ON "MaterialConsumption"("companyId", "consumptionNumber");

-- CreateIndex
CREATE INDEX "MaterialReturn_companyId_siteId_materialId_idx" ON "MaterialReturn"("companyId", "siteId", "materialId");

-- CreateIndex
CREATE UNIQUE INDEX "MaterialReturn_companyId_returnNumber_key" ON "MaterialReturn"("companyId", "returnNumber");

-- CreateIndex
CREATE INDEX "MaterialWastage_companyId_siteId_materialId_idx" ON "MaterialWastage"("companyId", "siteId", "materialId");

-- CreateIndex
CREATE UNIQUE INDEX "MaterialWastage_companyId_wastageNumber_key" ON "MaterialWastage"("companyId", "wastageNumber");

-- CreateIndex
CREATE INDEX "MaterialStockAdjustment_companyId_siteId_materialId_idx" ON "MaterialStockAdjustment"("companyId", "siteId", "materialId");

-- CreateIndex
CREATE UNIQUE INDEX "MaterialStockAdjustment_companyId_adjustmentNumber_key" ON "MaterialStockAdjustment"("companyId", "adjustmentNumber");

-- CreateIndex
CREATE UNIQUE INDEX "SiteMaterialConfig_companyId_siteId_materialId_key" ON "SiteMaterialConfig"("companyId", "siteId", "materialId");

-- AddForeignKey
ALTER TABLE "MaterialPurchaseInvoice" ADD CONSTRAINT "MaterialPurchaseInvoice_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialPurchaseInvoice" ADD CONSTRAINT "MaterialPurchaseInvoice_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialPurchaseInvoice" ADD CONSTRAINT "MaterialPurchaseInvoice_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialPurchaseInvoice" ADD CONSTRAINT "MaterialPurchaseInvoice_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialPurchaseItem" ADD CONSTRAINT "MaterialPurchaseItem_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "MaterialPurchaseInvoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialPurchaseItem" ADD CONSTRAINT "MaterialPurchaseItem_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierPayment" ADD CONSTRAINT "SupplierPayment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierPayment" ADD CONSTRAINT "SupplierPayment_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierPayment" ADD CONSTRAINT "SupplierPayment_purchaseInvoiceId_fkey" FOREIGN KEY ("purchaseInvoiceId") REFERENCES "MaterialPurchaseInvoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialIssue" ADD CONSTRAINT "MaterialIssue_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialIssue" ADD CONSTRAINT "MaterialIssue_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialIssue" ADD CONSTRAINT "MaterialIssue_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialIssue" ADD CONSTRAINT "MaterialIssue_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialConsumption" ADD CONSTRAINT "MaterialConsumption_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialConsumption" ADD CONSTRAINT "MaterialConsumption_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialConsumption" ADD CONSTRAINT "MaterialConsumption_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialConsumption" ADD CONSTRAINT "MaterialConsumption_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialReturn" ADD CONSTRAINT "MaterialReturn_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialReturn" ADD CONSTRAINT "MaterialReturn_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialReturn" ADD CONSTRAINT "MaterialReturn_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialReturn" ADD CONSTRAINT "MaterialReturn_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialReturn" ADD CONSTRAINT "MaterialReturn_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialWastage" ADD CONSTRAINT "MaterialWastage_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialWastage" ADD CONSTRAINT "MaterialWastage_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialWastage" ADD CONSTRAINT "MaterialWastage_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialWastage" ADD CONSTRAINT "MaterialWastage_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialStockAdjustment" ADD CONSTRAINT "MaterialStockAdjustment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialStockAdjustment" ADD CONSTRAINT "MaterialStockAdjustment_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialStockAdjustment" ADD CONSTRAINT "MaterialStockAdjustment_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialStockAdjustment" ADD CONSTRAINT "MaterialStockAdjustment_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SiteMaterialConfig" ADD CONSTRAINT "SiteMaterialConfig_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SiteMaterialConfig" ADD CONSTRAINT "SiteMaterialConfig_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SiteMaterialConfig" ADD CONSTRAINT "SiteMaterialConfig_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;
