-- CreateEnum
CREATE TYPE "FeeCategory" AS ENUM ('TUITION', 'TRANSPORT', 'OTHER');

-- AlterTable
ALTER TABLE "Fee" ADD COLUMN     "billingMonth" TEXT,
ADD COLUMN     "category" "FeeCategory" NOT NULL DEFAULT 'TUITION';

-- CreateIndex
CREATE INDEX "Fee_schoolId_billingMonth_idx" ON "Fee"("schoolId", "billingMonth");

-- CreateIndex
CREATE INDEX "Fee_category_idx" ON "Fee"("category");
