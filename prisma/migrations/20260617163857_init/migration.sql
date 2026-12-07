SET search_path TO sms, public;

/*
  Warnings:

  - A unique constraint covering the columns `[userId,schoolId]` on the table `Student` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[loginId,schoolId]` on the table `User` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "PaymentSessionStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- DropIndex
DROP INDEX "Student_userId_key";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "loginId" TEXT,
ALTER COLUMN "phone" DROP NOT NULL;

-- CreateTable
CREATE TABLE "PaymentSession" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "initiatedBy" TEXT NOT NULL,
    "feeCollectionId" TEXT NOT NULL,
    "tranId" TEXT NOT NULL,
    "amount" DECIMAL(65,30) NOT NULL,
    "status" "PaymentSessionStatus" NOT NULL,
    "valId" TEXT,
    "bankTranId" TEXT,
    "cardBrand" TEXT,
    "gatewayResponse" JSONB,
    "ipnVerified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "PaymentSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PaymentSession_tranId_key" ON "PaymentSession"("tranId");

-- CreateIndex
CREATE UNIQUE INDEX "Student_userId_schoolId_key" ON "Student"("userId", "schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "User_loginId_schoolId_key" ON "User"("loginId", "schoolId");
