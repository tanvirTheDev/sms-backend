SET search_path TO sms, public;

-- AlterEnum
ALTER TYPE "sms"."CounterType" ADD VALUE 'TRANSFER_CERT_NO';

-- AlterTable
ALTER TABLE "TransferCertificate" ADD COLUMN     "serialNo" TEXT;
