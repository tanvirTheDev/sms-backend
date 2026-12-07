SET search_path TO sms, public;

-- AlterTable
ALTER TABLE "sms"."StudentAttendance" ADD COLUMN     "source" "sms"."AttendanceMode" NOT NULL DEFAULT 'MANUAL',
ADD COLUMN     "timeIn" TIMESTAMP(3),
ADD COLUMN     "timeOut" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "sms"."StudentIdCard" ADD COLUMN     "qrVersion" INTEGER NOT NULL DEFAULT 1;

