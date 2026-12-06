-- DropForeignKey
ALTER TABLE "Transaction" DROP CONSTRAINT "Transaction_categoryId_fkey";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "largeExpenseLimit" DECIMAL(12,2) NOT NULL DEFAULT 5000,
ADD COLUMN     "notifyBills" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyBudget" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyLarge" BOOLEAN NOT NULL DEFAULT true;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE NO ACTION ON UPDATE CASCADE;
