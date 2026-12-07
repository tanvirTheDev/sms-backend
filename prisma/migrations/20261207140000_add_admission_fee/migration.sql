SET search_path TO sms, public;

-- AlterTable: admission fee capture + settlement on AdmissionApplication
ALTER TABLE "sms"."AdmissionApplication" ADD COLUMN     "admissionFee" DECIMAL(10,2),
ADD COLUMN     "feePaidAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "feeStatus" "sms"."PaymentStatus" NOT NULL DEFAULT 'UNPAID',
ADD COLUMN     "feePaymentMethod" "sms"."PaymentMethod",
ADD COLUMN     "feeTransactionId" TEXT,
ADD COLUMN     "feePaidAt" TIMESTAMP(3);
