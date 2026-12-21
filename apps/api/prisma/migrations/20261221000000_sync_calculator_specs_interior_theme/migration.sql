-- CreateEnum
CREATE TYPE "CalculatorCalcStatus" AS ENUM ('DRAFT', 'APPROVED');

-- AlterEnum
ALTER TYPE "QuotationPricingFormat" ADD VALUE 'TURNKEY_SQFT';

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "progressPercent" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Quotation" ADD COLUMN     "isTurnkeyPackage" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "materialSpecScheduleId" TEXT,
ADD COLUMN     "turnkeyPackage" JSONB NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "themePreference" TEXT NOT NULL DEFAULT 'system';

-- CreateTable
CREATE TABLE "CalculatorCalculation" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "calcNumber" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "calculatorType" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "status" "CalculatorCalcStatus" NOT NULL DEFAULT 'DRAFT',
    "versionNumber" INTEGER NOT NULL DEFAULT 1,
    "projectId" TEXT,
    "siteId" TEXT,
    "buildingName" TEXT,
    "floorName" TEXT,
    "roomName" TEXT,
    "wallReference" TEXT,
    "workActivity" TEXT,
    "inputs" JSONB NOT NULL,
    "openings" JSONB NOT NULL DEFAULT '[]',
    "assumptions" JSONB NOT NULL DEFAULT '[]',
    "resultsSummary" JSONB NOT NULL,
    "materialLines" JSONB NOT NULL DEFAULT '[]',
    "labourLines" JSONB NOT NULL DEFAULT '[]',
    "otherCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalMaterialCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalLabourCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "gstPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "gstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CalculatorCalculation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CalculatorCalculationVersion" (
    "id" TEXT NOT NULL,
    "calculationId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "inputs" JSONB NOT NULL,
    "openings" JSONB NOT NULL DEFAULT '[]',
    "resultsSummary" JSONB NOT NULL,
    "materialLines" JSONB NOT NULL DEFAULT '[]',
    "labourLines" JSONB NOT NULL DEFAULT '[]',
    "totalMaterialCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalLabourCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "changeNote" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CalculatorCalculationVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CalculatorBoq" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "boqNumber" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "projectId" TEXT,
    "siteId" TEXT,
    "status" "CalculatorCalcStatus" NOT NULL DEFAULT 'DRAFT',
    "equipmentCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "transportCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "otherCharges" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "gstRate" DECIMAL(5,2) NOT NULL DEFAULT 18,
    "subtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "gstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CalculatorBoq_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CalculatorBoqItem" (
    "id" TEXT NOT NULL,
    "boqId" TEXT NOT NULL,
    "sourceCalculationId" TEXT,
    "sourceCalcVersion" INTEGER,
    "sectionName" TEXT,
    "floorName" TEXT,
    "ksrbCode" TEXT,
    "category" TEXT NOT NULL DEFAULT 'MATERIAL',
    "materialId" TEXT,
    "itemName" TEXT NOT NULL,
    "description" TEXT,
    "unit" TEXT NOT NULL,
    "baseQuantity" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "wastagePercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "wastageQuantity" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "quantity" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "materialRate" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "labourRate" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "rate" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "CalculatorBoqItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CalculatorMaterialRate" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "siteId" TEXT,
    "supplierId" TEXT,
    "brand" TEXT,
    "specification" TEXT,
    "localPurchaseRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "localMarketRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "ratePerBag" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "ratePerKg" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "ratePerTonne" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "ratePerCft" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "ratePerCum" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "ratePerSqft" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "ratePerSqm" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "ratePerPiece" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "ratePerLitre" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "gstRate" DECIMAL(5,2) NOT NULL DEFAULT 18,
    "effectiveDate" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CalculatorMaterialRate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConstructionEstimate" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "estimateNumber" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "estimateType" TEXT NOT NULL DEFAULT 'NEW_CONSTRUCTION',
    "customerId" TEXT,
    "clientName" TEXT,
    "projectId" TEXT,
    "siteId" TEXT,
    "siteAddress" TEXT,
    "buildingType" TEXT,
    "numberOfFloors" INTEGER DEFAULT 1,
    "estimateDate" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validUntil" DATE,
    "preparedById" TEXT NOT NULL,
    "description" TEXT,
    "status" "CalculatorCalcStatus" NOT NULL DEFAULT 'DRAFT',
    "subtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "percentageAdditions" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "gstPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "gstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "sourceFilename" TEXT,
    "importWarnings" JSONB NOT NULL DEFAULT '[]',
    "termsAndConditions" TEXT,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConstructionEstimate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConstructionEstimateItem" (
    "id" TEXT NOT NULL,
    "estimateId" TEXT NOT NULL,
    "slNo" TEXT,
    "ksrbCode" TEXT,
    "workCategory" TEXT,
    "sectionName" TEXT,
    "floorName" TEXT,
    "nameOfWork" TEXT NOT NULL,
    "fullDescription" TEXT,
    "specifications" TEXT,
    "quantity" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "unit" TEXT NOT NULL DEFAULT 'NOS',
    "measurementMethod" TEXT NOT NULL DEFAULT 'DIRECT',
    "dimLength" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "dimWidth" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "dimHeight" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "dimDepth" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "dimCount" DECIMAL(10,2) NOT NULL DEFAULT 1,
    "measurementNotes" TEXT,
    "materialRate" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "labourRate" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "equipmentRate" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "rate" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "gstPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "gstIncludedInRate" BOOLEAN NOT NULL DEFAULT false,
    "gstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "finalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "isSectionHeader" BOOLEAN NOT NULL DEFAULT false,
    "isSubtotalRow" BOOLEAN NOT NULL DEFAULT false,
    "isPercentageItem" BOOLEAN NOT NULL DEFAULT false,
    "percentageValue" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "sourceCalculationId" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ConstructionEstimateItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaterialBrandCatalog" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "stageCode" TEXT NOT NULL,
    "stageTitle" TEXT,
    "materialCategory" TEXT NOT NULL,
    "materialName" TEXT NOT NULL,
    "brandName" TEXT NOT NULL,
    "productSeries" TEXT,
    "modelNumber" TEXT,
    "grade" TEXT,
    "size" TEXT,
    "thickness" TEXT,
    "specification" TEXT,
    "colour" TEXT,
    "finish" TEXT,
    "quality" TEXT,
    "imageUrl" TEXT,
    "datasheetUrl" TEXT,
    "warrantyInfo" TEXT,
    "manufacturerDetails" TEXT,
    "materialId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MaterialBrandCatalog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientMaterialSchedule" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "scheduleNumber" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "projectId" TEXT,
    "siteId" TEXT,
    "customerId" TEXT,
    "clientName" TEXT,
    "siteAddress" TEXT,
    "projectOverview" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "revisionNumber" INTEGER NOT NULL DEFAULT 1,
    "clientComments" TEXT,
    "contractorSignedBy" TEXT,
    "clientSignedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientMaterialSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientMaterialScheduleItem" (
    "id" TEXT NOT NULL,
    "scheduleId" TEXT NOT NULL,
    "stageCode" TEXT NOT NULL,
    "stageTitle" TEXT NOT NULL,
    "stageOrder" INTEGER NOT NULL DEFAULT 1,
    "materialCategory" TEXT NOT NULL,
    "materialName" TEXT NOT NULL,
    "brandName" TEXT,
    "productSeries" TEXT,
    "modelNumber" TEXT,
    "grade" TEXT,
    "size" TEXT,
    "thickness" TEXT,
    "colour" TEXT,
    "finish" TEXT,
    "quality" TEXT,
    "technicalSpec" TEXT,
    "applicationArea" TEXT,
    "floorName" TEXT,
    "roomName" TEXT,
    "manufacturer" TEXT,
    "imageUrl" TEXT,
    "referenceUrl" TEXT,
    "remarks" TEXT,
    "catalogId" TEXT,
    "materialId" TEXT,
    "boqItemRef" TEXT,
    "isAlternative" BOOLEAN NOT NULL DEFAULT false,
    "parentItemId" TEXT,
    "optionStatus" TEXT NOT NULL DEFAULT 'SELECTED',
    "clientNote" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ClientMaterialScheduleItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientMaterialScheduleRevision" (
    "id" TEXT NOT NULL,
    "scheduleId" TEXT NOT NULL,
    "revisionNumber" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "changeReason" TEXT,
    "clientComments" TEXT,
    "itemsSnapshot" JSONB NOT NULL DEFAULT '[]',
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientMaterialScheduleRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InteriorProject" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "projectType" TEXT NOT NULL DEFAULT 'COMPLETE_RESIDENTIAL',
    "packageTier" TEXT NOT NULL DEFAULT 'STANDARD',
    "packageConfig" JSONB NOT NULL DEFAULT '{}',
    "projectId" TEXT,
    "siteId" TEXT,
    "customerId" TEXT,
    "clientName" TEXT,
    "siteAddress" TEXT,
    "areaSqFt" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "clientPriceVisible" BOOLEAN NOT NULL DEFAULT true,
    "approvalPolicy" JSONB NOT NULL DEFAULT '{"requireReapprovalOnChange":true}',
    "taxRate" DECIMAL(5,2) NOT NULL DEFAULT 18,
    "discountType" TEXT NOT NULL DEFAULT 'FIXED',
    "discountValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "installationCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "transportCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "otherCharges" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "termsAndConditions" TEXT,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InteriorProject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InteriorFloor" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "interiorProjectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "levelOrder" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InteriorFloor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InteriorRoom" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "interiorProjectId" TEXT NOT NULL,
    "floorId" TEXT,
    "roomType" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "areaSqFt" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "dimensions" TEXT,
    "referenceImageUrl" TEXT,
    "notes" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InteriorRoom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InteriorCategory" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "budgetGroup" TEXT NOT NULL DEFAULT 'General / Custom',
    "description" TEXT,
    "customFieldsSchema" JSONB NOT NULL DEFAULT '[]',
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InteriorCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InteriorSubcategory" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InteriorSubcategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InteriorProduct" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "categoryId" TEXT,
    "subcategoryId" TEXT,
    "materialId" TEXT,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "categoryName" TEXT NOT NULL,
    "subcategoryName" TEXT,
    "brand" TEXT,
    "manufacturer" TEXT,
    "modelNumber" TEXT,
    "description" TEXT,
    "materialType" TEXT,
    "materialGrade" TEXT,
    "dimensions" TEXT,
    "thickness" TEXT,
    "colour" TEXT,
    "finish" TEXT,
    "texture" TEXT,
    "designPattern" TEXT,
    "technicalSpecs" TEXT,
    "installationMethod" TEXT,
    "warranty" TEXT,
    "manufacturerUrl" TEXT,
    "productUrl" TEXT,
    "datasheetUrl" TEXT,
    "primaryImageUrl" TEXT,
    "defaultUnit" TEXT NOT NULL DEFAULT 'Nos.',
    "defaultRate" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "pricingMode" TEXT NOT NULL DEFAULT 'SUPPLY_AND_INSTALL',
    "customAttributes" JSONB NOT NULL DEFAULT '{}',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InteriorProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InteriorProductImage" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "caption" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InteriorProductImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InteriorProductSpecification" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "specKey" TEXT NOT NULL,
    "specValue" TEXT NOT NULL,
    "unit" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "InteriorProductSpecification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InteriorSelection" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "interiorProjectId" TEXT NOT NULL,
    "floorId" TEXT,
    "roomId" TEXT NOT NULL,
    "categoryId" TEXT,
    "productId" TEXT,
    "materialId" TEXT,
    "productName" TEXT NOT NULL,
    "categoryName" TEXT NOT NULL,
    "subcategoryName" TEXT,
    "budgetGroup" TEXT NOT NULL DEFAULT 'Furniture',
    "brand" TEXT,
    "manufacturer" TEXT,
    "modelNumber" TEXT,
    "sku" TEXT,
    "primaryImageUrl" TEXT,
    "galleryImages" JSONB NOT NULL DEFAULT '[]',
    "description" TEXT,
    "materialType" TEXT,
    "materialGrade" TEXT,
    "dimensions" TEXT,
    "thickness" TEXT,
    "colour" TEXT,
    "finish" TEXT,
    "texture" TEXT,
    "designPattern" TEXT,
    "technicalSpecs" TEXT,
    "installationMethod" TEXT,
    "warranty" TEXT,
    "manufacturerUrl" TEXT,
    "productUrl" TEXT,
    "datasheetUrl" TEXT,
    "customFields" JSONB NOT NULL DEFAULT '{}',
    "pricingMode" TEXT NOT NULL DEFAULT 'SUPPLY_AND_INSTALL',
    "quantity" DECIMAL(12,3) NOT NULL DEFAULT 1,
    "unit" TEXT NOT NULL DEFAULT 'Nos.',
    "estimatedRate" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "internalCostRate" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "approvalStatus" TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
    "versionNumber" INTEGER NOT NULL DEFAULT 1,
    "isAlternative" BOOLEAN NOT NULL DEFAULT false,
    "parentSelectionId" TEXT,
    "comparisonGroupKey" TEXT,
    "referenceImageId" TEXT,
    "remarks" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InteriorSelection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InteriorSelectionVersion" (
    "id" TEXT NOT NULL,
    "selectionId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "changeReason" TEXT,
    "snapshot" JSONB NOT NULL,
    "changedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InteriorSelectionVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InteriorProductApproval" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "interiorProjectId" TEXT NOT NULL,
    "selectionId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL DEFAULT 1,
    "decision" TEXT NOT NULL,
    "decidedByName" TEXT NOT NULL,
    "decidedByUserId" TEXT,
    "comments" TEXT,
    "previousSelectionSnapshot" JSONB,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InteriorProductApproval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InteriorReferenceImage" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "interiorProjectId" TEXT NOT NULL,
    "roomId" TEXT,
    "imageType" TEXT NOT NULL DEFAULT 'REFERENCE_PHOTO',
    "title" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "notes" TEXT,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InteriorReferenceImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InteriorMoodBoard" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "interiorProjectId" TEXT NOT NULL,
    "roomId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "themePalette" TEXT,
    "layoutItems" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InteriorMoodBoard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InteriorBudget" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "interiorProjectId" TEXT NOT NULL,
    "productTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "categoryBreakdown" JSONB NOT NULL DEFAULT '{}',
    "roomBreakdown" JSONB NOT NULL DEFAULT '[]',
    "installationCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "transportCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "otherCharges" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "finalEstimatedBudget" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InteriorBudget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InteriorQuotationLink" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "interiorProjectId" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "linkedById" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InteriorQuotationLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InteriorInstallationRecord" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "interiorProjectId" TEXT NOT NULL,
    "selectionId" TEXT NOT NULL,
    "roomId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "purchaseRequisitionId" TEXT,
    "assignedTo" TEXT,
    "scheduledDate" DATE,
    "completedDate" DATE,
    "remarks" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InteriorInstallationRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CalculatorCalculation_companyId_calculatorType_idx" ON "CalculatorCalculation"("companyId", "calculatorType");

-- CreateIndex
CREATE INDEX "CalculatorCalculation_companyId_projectId_siteId_idx" ON "CalculatorCalculation"("companyId", "projectId", "siteId");

-- CreateIndex
CREATE UNIQUE INDEX "CalculatorCalculation_companyId_calcNumber_key" ON "CalculatorCalculation"("companyId", "calcNumber");

-- CreateIndex
CREATE UNIQUE INDEX "CalculatorCalculationVersion_calculationId_versionNumber_key" ON "CalculatorCalculationVersion"("calculationId", "versionNumber");

-- CreateIndex
CREATE INDEX "CalculatorBoq_companyId_projectId_siteId_idx" ON "CalculatorBoq"("companyId", "projectId", "siteId");

-- CreateIndex
CREATE UNIQUE INDEX "CalculatorBoq_companyId_boqNumber_key" ON "CalculatorBoq"("companyId", "boqNumber");

-- CreateIndex
CREATE INDEX "CalculatorBoqItem_boqId_idx" ON "CalculatorBoqItem"("boqId");

-- CreateIndex
CREATE INDEX "CalculatorMaterialRate_companyId_materialId_siteId_idx" ON "CalculatorMaterialRate"("companyId", "materialId", "siteId");

-- CreateIndex
CREATE INDEX "ConstructionEstimate_companyId_projectId_siteId_idx" ON "ConstructionEstimate"("companyId", "projectId", "siteId");

-- CreateIndex
CREATE UNIQUE INDEX "ConstructionEstimate_companyId_estimateNumber_key" ON "ConstructionEstimate"("companyId", "estimateNumber");

-- CreateIndex
CREATE INDEX "ConstructionEstimateItem_estimateId_idx" ON "ConstructionEstimateItem"("estimateId");

-- CreateIndex
CREATE INDEX "MaterialBrandCatalog_companyId_stageCode_idx" ON "MaterialBrandCatalog"("companyId", "stageCode");

-- CreateIndex
CREATE INDEX "MaterialBrandCatalog_companyId_materialCategory_idx" ON "MaterialBrandCatalog"("companyId", "materialCategory");

-- CreateIndex
CREATE INDEX "ClientMaterialSchedule_companyId_projectId_customerId_idx" ON "ClientMaterialSchedule"("companyId", "projectId", "customerId");

-- CreateIndex
CREATE UNIQUE INDEX "ClientMaterialSchedule_companyId_scheduleNumber_key" ON "ClientMaterialSchedule"("companyId", "scheduleNumber");

-- CreateIndex
CREATE INDEX "ClientMaterialScheduleItem_scheduleId_stageOrder_idx" ON "ClientMaterialScheduleItem"("scheduleId", "stageOrder");

-- CreateIndex
CREATE UNIQUE INDEX "ClientMaterialScheduleRevision_scheduleId_revisionNumber_key" ON "ClientMaterialScheduleRevision"("scheduleId", "revisionNumber");

-- CreateIndex
CREATE INDEX "InteriorProject_companyId_projectId_customerId_idx" ON "InteriorProject"("companyId", "projectId", "customerId");

-- CreateIndex
CREATE UNIQUE INDEX "InteriorProject_companyId_code_key" ON "InteriorProject"("companyId", "code");

-- CreateIndex
CREATE INDEX "InteriorFloor_interiorProjectId_levelOrder_idx" ON "InteriorFloor"("interiorProjectId", "levelOrder");

-- CreateIndex
CREATE INDEX "InteriorRoom_interiorProjectId_sortOrder_idx" ON "InteriorRoom"("interiorProjectId", "sortOrder");

-- CreateIndex
CREATE INDEX "InteriorCategory_companyId_isActive_idx" ON "InteriorCategory"("companyId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "InteriorCategory_companyId_code_key" ON "InteriorCategory"("companyId", "code");

-- CreateIndex
CREATE INDEX "InteriorSubcategory_companyId_categoryId_idx" ON "InteriorSubcategory"("companyId", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "InteriorSubcategory_categoryId_code_key" ON "InteriorSubcategory"("categoryId", "code");

-- CreateIndex
CREATE INDEX "InteriorProduct_companyId_categoryName_brand_idx" ON "InteriorProduct"("companyId", "categoryName", "brand");

-- CreateIndex
CREATE UNIQUE INDEX "InteriorProduct_companyId_sku_key" ON "InteriorProduct"("companyId", "sku");

-- CreateIndex
CREATE INDEX "InteriorProductImage_productId_sortOrder_idx" ON "InteriorProductImage"("productId", "sortOrder");

-- CreateIndex
CREATE INDEX "InteriorProductSpecification_productId_sortOrder_idx" ON "InteriorProductSpecification"("productId", "sortOrder");

-- CreateIndex
CREATE INDEX "InteriorSelection_companyId_interiorProjectId_roomId_idx" ON "InteriorSelection"("companyId", "interiorProjectId", "roomId");

-- CreateIndex
CREATE UNIQUE INDEX "InteriorSelectionVersion_selectionId_versionNumber_key" ON "InteriorSelectionVersion"("selectionId", "versionNumber");

-- CreateIndex
CREATE INDEX "InteriorProductApproval_interiorProjectId_selectionId_idx" ON "InteriorProductApproval"("interiorProjectId", "selectionId");

-- CreateIndex
CREATE INDEX "InteriorReferenceImage_interiorProjectId_roomId_idx" ON "InteriorReferenceImage"("interiorProjectId", "roomId");

-- CreateIndex
CREATE INDEX "InteriorMoodBoard_interiorProjectId_roomId_idx" ON "InteriorMoodBoard"("interiorProjectId", "roomId");

-- CreateIndex
CREATE UNIQUE INDEX "InteriorBudget_interiorProjectId_key" ON "InteriorBudget"("interiorProjectId");

-- CreateIndex
CREATE UNIQUE INDEX "InteriorQuotationLink_interiorProjectId_quotationId_key" ON "InteriorQuotationLink"("interiorProjectId", "quotationId");

-- CreateIndex
CREATE INDEX "InteriorInstallationRecord_interiorProjectId_status_idx" ON "InteriorInstallationRecord"("interiorProjectId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "InteriorInstallationRecord_selectionId_key" ON "InteriorInstallationRecord"("selectionId");

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_materialSpecScheduleId_fkey" FOREIGN KEY ("materialSpecScheduleId") REFERENCES "ClientMaterialSchedule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorCalculation" ADD CONSTRAINT "CalculatorCalculation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorCalculation" ADD CONSTRAINT "CalculatorCalculation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorCalculation" ADD CONSTRAINT "CalculatorCalculation_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorCalculationVersion" ADD CONSTRAINT "CalculatorCalculationVersion_calculationId_fkey" FOREIGN KEY ("calculationId") REFERENCES "CalculatorCalculation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorBoq" ADD CONSTRAINT "CalculatorBoq_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorBoq" ADD CONSTRAINT "CalculatorBoq_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorBoq" ADD CONSTRAINT "CalculatorBoq_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorBoqItem" ADD CONSTRAINT "CalculatorBoqItem_boqId_fkey" FOREIGN KEY ("boqId") REFERENCES "CalculatorBoq"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorBoqItem" ADD CONSTRAINT "CalculatorBoqItem_sourceCalculationId_fkey" FOREIGN KEY ("sourceCalculationId") REFERENCES "CalculatorCalculation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorBoqItem" ADD CONSTRAINT "CalculatorBoqItem_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorMaterialRate" ADD CONSTRAINT "CalculatorMaterialRate_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorMaterialRate" ADD CONSTRAINT "CalculatorMaterialRate_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorMaterialRate" ADD CONSTRAINT "CalculatorMaterialRate_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorMaterialRate" ADD CONSTRAINT "CalculatorMaterialRate_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConstructionEstimate" ADD CONSTRAINT "ConstructionEstimate_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConstructionEstimate" ADD CONSTRAINT "ConstructionEstimate_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConstructionEstimate" ADD CONSTRAINT "ConstructionEstimate_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConstructionEstimate" ADD CONSTRAINT "ConstructionEstimate_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConstructionEstimateItem" ADD CONSTRAINT "ConstructionEstimateItem_estimateId_fkey" FOREIGN KEY ("estimateId") REFERENCES "ConstructionEstimate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConstructionEstimateItem" ADD CONSTRAINT "ConstructionEstimateItem_sourceCalculationId_fkey" FOREIGN KEY ("sourceCalculationId") REFERENCES "CalculatorCalculation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialBrandCatalog" ADD CONSTRAINT "MaterialBrandCatalog_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialBrandCatalog" ADD CONSTRAINT "MaterialBrandCatalog_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientMaterialSchedule" ADD CONSTRAINT "ClientMaterialSchedule_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientMaterialSchedule" ADD CONSTRAINT "ClientMaterialSchedule_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientMaterialSchedule" ADD CONSTRAINT "ClientMaterialSchedule_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientMaterialSchedule" ADD CONSTRAINT "ClientMaterialSchedule_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientMaterialScheduleItem" ADD CONSTRAINT "ClientMaterialScheduleItem_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "ClientMaterialSchedule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientMaterialScheduleItem" ADD CONSTRAINT "ClientMaterialScheduleItem_catalogId_fkey" FOREIGN KEY ("catalogId") REFERENCES "MaterialBrandCatalog"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientMaterialScheduleItem" ADD CONSTRAINT "ClientMaterialScheduleItem_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientMaterialScheduleRevision" ADD CONSTRAINT "ClientMaterialScheduleRevision_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "ClientMaterialSchedule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorProject" ADD CONSTRAINT "InteriorProject_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorProject" ADD CONSTRAINT "InteriorProject_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorProject" ADD CONSTRAINT "InteriorProject_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorProject" ADD CONSTRAINT "InteriorProject_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorFloor" ADD CONSTRAINT "InteriorFloor_interiorProjectId_fkey" FOREIGN KEY ("interiorProjectId") REFERENCES "InteriorProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorRoom" ADD CONSTRAINT "InteriorRoom_interiorProjectId_fkey" FOREIGN KEY ("interiorProjectId") REFERENCES "InteriorProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorRoom" ADD CONSTRAINT "InteriorRoom_floorId_fkey" FOREIGN KEY ("floorId") REFERENCES "InteriorFloor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorCategory" ADD CONSTRAINT "InteriorCategory_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorSubcategory" ADD CONSTRAINT "InteriorSubcategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "InteriorCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorProduct" ADD CONSTRAINT "InteriorProduct_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorProduct" ADD CONSTRAINT "InteriorProduct_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "InteriorCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorProduct" ADD CONSTRAINT "InteriorProduct_subcategoryId_fkey" FOREIGN KEY ("subcategoryId") REFERENCES "InteriorSubcategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorProduct" ADD CONSTRAINT "InteriorProduct_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorProductImage" ADD CONSTRAINT "InteriorProductImage_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InteriorProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorProductSpecification" ADD CONSTRAINT "InteriorProductSpecification_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InteriorProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorSelection" ADD CONSTRAINT "InteriorSelection_interiorProjectId_fkey" FOREIGN KEY ("interiorProjectId") REFERENCES "InteriorProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorSelection" ADD CONSTRAINT "InteriorSelection_floorId_fkey" FOREIGN KEY ("floorId") REFERENCES "InteriorFloor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorSelection" ADD CONSTRAINT "InteriorSelection_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "InteriorRoom"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorSelection" ADD CONSTRAINT "InteriorSelection_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "InteriorCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorSelection" ADD CONSTRAINT "InteriorSelection_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InteriorProduct"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorSelection" ADD CONSTRAINT "InteriorSelection_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorSelectionVersion" ADD CONSTRAINT "InteriorSelectionVersion_selectionId_fkey" FOREIGN KEY ("selectionId") REFERENCES "InteriorSelection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorProductApproval" ADD CONSTRAINT "InteriorProductApproval_interiorProjectId_fkey" FOREIGN KEY ("interiorProjectId") REFERENCES "InteriorProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorProductApproval" ADD CONSTRAINT "InteriorProductApproval_selectionId_fkey" FOREIGN KEY ("selectionId") REFERENCES "InteriorSelection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorReferenceImage" ADD CONSTRAINT "InteriorReferenceImage_interiorProjectId_fkey" FOREIGN KEY ("interiorProjectId") REFERENCES "InteriorProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorReferenceImage" ADD CONSTRAINT "InteriorReferenceImage_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "InteriorRoom"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorMoodBoard" ADD CONSTRAINT "InteriorMoodBoard_interiorProjectId_fkey" FOREIGN KEY ("interiorProjectId") REFERENCES "InteriorProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorMoodBoard" ADD CONSTRAINT "InteriorMoodBoard_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "InteriorRoom"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorBudget" ADD CONSTRAINT "InteriorBudget_interiorProjectId_fkey" FOREIGN KEY ("interiorProjectId") REFERENCES "InteriorProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorQuotationLink" ADD CONSTRAINT "InteriorQuotationLink_interiorProjectId_fkey" FOREIGN KEY ("interiorProjectId") REFERENCES "InteriorProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorQuotationLink" ADD CONSTRAINT "InteriorQuotationLink_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorInstallationRecord" ADD CONSTRAINT "InteriorInstallationRecord_interiorProjectId_fkey" FOREIGN KEY ("interiorProjectId") REFERENCES "InteriorProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorInstallationRecord" ADD CONSTRAINT "InteriorInstallationRecord_selectionId_fkey" FOREIGN KEY ("selectionId") REFERENCES "InteriorSelection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InteriorInstallationRecord" ADD CONSTRAINT "InteriorInstallationRecord_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "InteriorRoom"("id") ON DELETE SET NULL ON UPDATE CASCADE;

