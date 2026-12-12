-- AlterEnum
ALTER TYPE "DocumentStatus" ADD VALUE 'RECEIVED';

-- AlterTable
ALTER TABLE "PurchaseOrder" ADD COLUMN     "items" INTEGER NOT NULL DEFAULT 1;
