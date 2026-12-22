-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "CompanyStatus" ADD VALUE 'PENDING_APPROVAL';
ALTER TYPE "CompanyStatus" ADD VALUE 'REJECTED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SaasPaymentStatus" ADD VALUE 'REJECTED';
ALTER TYPE "SaasPaymentStatus" ADD VALUE 'PARTIALLY_PAID';

-- AlterEnum
ALTER TYPE "SupportRequestStatus" ADD VALUE 'WAITING_FOR_CUSTOMER';

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "approvedByUserId" TEXT,
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "suspendedAt" TIMESTAMP(3),
ADD COLUMN     "suspendedByUserId" TEXT,
ADD COLUMN     "suspensionReason" TEXT;

-- AlterTable
ALTER TABLE "SaasPaymentRecord" ADD COLUMN     "expectedAmount" DECIMAL(12,2),
ADD COLUMN     "proofFileName" TEXT,
ADD COLUMN     "proofUrl" TEXT,
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "submittedByUserId" TEXT;

-- AlterTable
ALTER TABLE "SaasPlan" ADD COLUMN     "apiAccess" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "gracePeriodDays" INTEGER NOT NULL DEFAULT 7,
ADD COLUMN     "maxFileSizeMb" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "supportLevel" TEXT NOT NULL DEFAULT 'STANDARD';

-- AlterTable
ALTER TABLE "SaasSupportRequest" ADD COLUMN     "assignedToUserId" TEXT,
ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'BILLING';

-- CreateTable
CREATE TABLE "SaasNotification" (
    "id" TEXT NOT NULL,
    "companyId" TEXT,
    "audience" TEXT NOT NULL DEFAULT 'SAAS_ADMIN',
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SaasNotification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SaasNotification_audience_isRead_createdAt_idx" ON "SaasNotification"("audience", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "SaasNotification_companyId_isRead_createdAt_idx" ON "SaasNotification"("companyId", "isRead", "createdAt");

-- AddForeignKey
ALTER TABLE "SaasNotification" ADD CONSTRAINT "SaasNotification_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
