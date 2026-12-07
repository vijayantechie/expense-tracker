-- CreateEnum
CREATE TYPE "SmsStatus" AS ENUM ('PENDING', 'MATCHED', 'ADDED', 'IGNORED');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "smsKeyHash" TEXT;

-- CreateTable
CREATE TABLE "SmsImport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rawHash" TEXT NOT NULL,
    "raw" TEXT NOT NULL,
    "sender" TEXT,
    "type" "TxnType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "merchant" TEXT,
    "last4" TEXT,
    "refNo" TEXT,
    "status" "SmsStatus" NOT NULL DEFAULT 'PENDING',
    "matchId" TEXT,
    "transactionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SmsImport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MerchantRule" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,

    CONSTRAINT "MerchantRule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_smsKeyHash_key" ON "User"("smsKeyHash");

-- CreateIndex
CREATE INDEX "SmsImport_userId_status_idx" ON "SmsImport"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "SmsImport_userId_rawHash_key" ON "SmsImport"("userId", "rawHash");

-- CreateIndex
CREATE UNIQUE INDEX "MerchantRule_userId_keyword_key" ON "MerchantRule"("userId", "keyword");

-- AddForeignKey
ALTER TABLE "SmsImport" ADD CONSTRAINT "SmsImport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SmsImport" ADD CONSTRAINT "SmsImport_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MerchantRule" ADD CONSTRAINT "MerchantRule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MerchantRule" ADD CONSTRAINT "MerchantRule_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;
