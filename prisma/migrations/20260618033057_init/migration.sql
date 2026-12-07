SET search_path TO sms, public;

-- AlterTable
ALTER TABLE "PaymentSession" ADD COLUMN     "cardType" TEXT,
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'BDT',
ADD COLUMN     "storeAmount" DECIMAL(65,30);

-- CreateIndex
CREATE INDEX "PaymentSession_schoolId_idx" ON "PaymentSession"("schoolId");

-- CreateIndex
CREATE INDEX "PaymentSession_studentId_idx" ON "PaymentSession"("studentId");

-- CreateIndex
CREATE INDEX "PaymentSession_feeCollectionId_idx" ON "PaymentSession"("feeCollectionId");

-- AddForeignKey
ALTER TABLE "PaymentSession" ADD CONSTRAINT "PaymentSession_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentSession" ADD CONSTRAINT "PaymentSession_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentSession" ADD CONSTRAINT "PaymentSession_feeCollectionId_fkey" FOREIGN KEY ("feeCollectionId") REFERENCES "FeeCollection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
