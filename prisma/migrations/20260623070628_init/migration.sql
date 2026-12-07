SET search_path TO sms, public;

-- CreateEnum
CREATE TYPE "WeekStart" AS ENUM ('SUNDAY', 'SATURDAY', 'MONDAY');

-- CreateEnum
CREATE TYPE "AttendanceMode" AS ENUM ('MANUAL', 'QR_CODE', 'BIOMETRIC');

-- CreateEnum
CREATE TYPE "ReceiptNumberFormat" AS ENUM ('SEQUENTIAL', 'YEAR_SEQUENTIAL', 'YEAR_MONTH_SEQ');

-- CreateEnum
CREATE TYPE "ResultPublishMode" AS ENUM ('MANUAL', 'AUTOMATIC');

-- CreateEnum
CREATE TYPE "StudentIdFormat" AS ENUM ('YEAR_SEQ', 'SHORT_YEAR_SEQ', 'EIIN_YEAR_SEQ', 'PREFIX_YEAR_SEQ', 'PREFIX_SEQ', 'SEQ_ONLY', 'CUSTOM');

-- CreateEnum
CREATE TYPE "CounterType" AS ENUM ('RECEIPT_NUMBER', 'STUDENT_ID');

-- CreateTable
CREATE TABLE "SchoolSettings" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "weekStart" "WeekStart" NOT NULL DEFAULT 'SUNDAY',
    "workingDaysPerWeek" INTEGER NOT NULL DEFAULT 6,
    "classPeriodsPerDay" INTEGER NOT NULL DEFAULT 8,
    "periodDurationMinutes" INTEGER NOT NULL DEFAULT 45,
    "attendanceMode" "AttendanceMode" NOT NULL DEFAULT 'MANUAL',
    "lateThresholdMinutes" INTEGER NOT NULL DEFAULT 15,
    "minAttendancePercent" INTEGER NOT NULL DEFAULT 75,
    "smsOnAbsence" BOOLEAN NOT NULL DEFAULT true,
    "studentIdFormat" "StudentIdFormat" NOT NULL DEFAULT 'YEAR_SEQ',
    "studentIdPrefix" TEXT,
    "receiptNumberFormat" "ReceiptNumberFormat" NOT NULL DEFAULT 'YEAR_SEQUENTIAL',
    "receiptPrefix" TEXT,
    "lateFeeEnabled" BOOLEAN NOT NULL DEFAULT false,
    "lateFeeAmount" DECIMAL(8,2),
    "lateFeeAfterDay" INTEGER,
    "waivingRequiresAdmin" BOOLEAN NOT NULL DEFAULT true,
    "resultPublishMode" "ResultPublishMode" NOT NULL DEFAULT 'MANUAL',
    "showGpaOnResult" BOOLEAN NOT NULL DEFAULT true,
    "showPositionOnResult" BOOLEAN NOT NULL DEFAULT true,
    "libraryEnabled" BOOLEAN NOT NULL DEFAULT true,
    "maxBooksPerStudent" INTEGER NOT NULL DEFAULT 2,
    "maxIssueDays" INTEGER NOT NULL DEFAULT 14,
    "libraryFinePerDay" DECIMAL(6,2) NOT NULL DEFAULT 2.00,
    "transportEnabled" BOOLEAN NOT NULL DEFAULT false,
    "parentPortalEnabled" BOOLEAN NOT NULL DEFAULT true,
    "studentPortalEnabled" BOOLEAN NOT NULL DEFAULT true,
    "showFeeInPortal" BOOLEAN NOT NULL DEFAULT true,
    "showResultInPortal" BOOLEAN NOT NULL DEFAULT true,
    "showAttendanceInPortal" BOOLEAN NOT NULL DEFAULT true,
    "showNoticeInPortal" BOOLEAN NOT NULL DEFAULT true,
    "notifyFeeReminder" BOOLEAN NOT NULL DEFAULT true,
    "feeReminderDaysBefore" INTEGER NOT NULL DEFAULT 5,
    "notifyExamSchedule" BOOLEAN NOT NULL DEFAULT true,
    "notifyResultPublished" BOOLEAN NOT NULL DEFAULT true,
    "notifyAbsence" BOOLEAN NOT NULL DEFAULT true,
    "primaryColor" TEXT,
    "footerText" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SchoolSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemSettings" (
    "id" TEXT NOT NULL DEFAULT 'SYSTEM',
    "trialDays" INTEGER NOT NULL DEFAULT 30,
    "trialSmsQuota" INTEGER NOT NULL DEFAULT 200,
    "autoExpireTrials" BOOLEAN NOT NULL DEFAULT true,
    "basicPlanMonthlyPrice" DECIMAL(10,2) NOT NULL DEFAULT 3000,
    "standardPlanMonthlyPrice" DECIMAL(10,2) NOT NULL DEFAULT 6000,
    "premiumPlanMonthlyPrice" DECIMAL(10,2) NOT NULL DEFAULT 12000,
    "basicPlanSmsQuota" INTEGER NOT NULL DEFAULT 500,
    "standardPlanSmsQuota" INTEGER NOT NULL DEFAULT 2000,
    "premiumPlanSmsQuota" INTEGER NOT NULL DEFAULT 5000,
    "platformSmsProvider" TEXT,
    "platformSmsSenderId" TEXT,
    "maxUploadSizeMb" INTEGER NOT NULL DEFAULT 5,
    "allowedFileTypes" TEXT[] DEFAULT ARRAY['jpg', 'jpeg', 'png', 'pdf', 'docx']::TEXT[],
    "storageProvider" TEXT NOT NULL DEFAULT 'local',
    "cdnBaseUrl" TEXT,
    "maintenanceMode" BOOLEAN NOT NULL DEFAULT false,
    "maintenanceMessage" TEXT,
    "maintenanceAllowAdmin" BOOLEAN NOT NULL DEFAULT true,
    "platformName" TEXT NOT NULL DEFAULT 'EduManage BD',
    "platformLogoUrl" TEXT,
    "platformUrl" TEXT NOT NULL DEFAULT 'https://edumanage.com.bd',
    "supportEmail" TEXT NOT NULL DEFAULT 'support@edumanage.com.bd',
    "supportPhone" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchoolCounter" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "counterType" "CounterType" NOT NULL,
    "lastValue" INTEGER NOT NULL DEFAULT 0,
    "prefix" TEXT,
    "year" INTEGER,

    CONSTRAINT "SchoolCounter_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SchoolSettings_schoolId_key" ON "SchoolSettings"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "SchoolCounter_schoolId_counterType_year_key" ON "SchoolCounter"("schoolId", "counterType", "year");

-- AddForeignKey
ALTER TABLE "SchoolSettings" ADD CONSTRAINT "SchoolSettings_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolCounter" ADD CONSTRAINT "SchoolCounter_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
