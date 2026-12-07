SET search_path TO sms, public;

-- AlterEnum: new counter type for admission application numbering
ALTER TYPE "sms"."CounterType" ADD VALUE 'ADMISSION_NO';

-- CreateEnum
CREATE TYPE "sms"."AdmissionStatus" AS ENUM ('APPLIED', 'ADMITTED', 'REJECTED');

-- CreateTable
CREATE TABLE "sms"."AdmissionApplication" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "applicationNo" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameBn" TEXT,
    "birthRegNo" TEXT,
    "nid" TEXT,
    "gender" "sms"."Gender" NOT NULL,
    "religion" "sms"."Religion",
    "bloodGroup" "sms"."BloodGroup",
    "dateOfBirth" TIMESTAMP(3),
    "photo" TEXT,
    "address" TEXT,
    "previousSchool" TEXT,
    "desiredClassId" TEXT NOT NULL,
    "guardianName" TEXT NOT NULL,
    "guardianPhone" TEXT NOT NULL,
    "guardianRelation" "sms"."GuardianRelation" NOT NULL DEFAULT 'FATHER',
    "status" "sms"."AdmissionStatus" NOT NULL DEFAULT 'APPLIED',
    "rejectReason" TEXT,
    "studentId" TEXT,
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "admittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdmissionApplication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdmissionApplication_studentId_key" ON "sms"."AdmissionApplication"("studentId");

-- CreateIndex
CREATE INDEX "AdmissionApplication_schoolId_status_idx" ON "sms"."AdmissionApplication"("schoolId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "AdmissionApplication_schoolId_applicationNo_key" ON "sms"."AdmissionApplication"("schoolId", "applicationNo");

-- AddForeignKey
ALTER TABLE "sms"."AdmissionApplication" ADD CONSTRAINT "AdmissionApplication_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "sms"."School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sms"."AdmissionApplication" ADD CONSTRAINT "AdmissionApplication_desiredClassId_fkey" FOREIGN KEY ("desiredClassId") REFERENCES "sms"."Class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sms"."AdmissionApplication" ADD CONSTRAINT "AdmissionApplication_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "sms"."Student"("id") ON DELETE SET NULL ON UPDATE CASCADE;
