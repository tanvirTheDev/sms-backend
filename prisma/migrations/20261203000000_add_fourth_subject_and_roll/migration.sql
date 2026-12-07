SET search_path TO sms, public;

-- AlterTable: BD 4th/additional subject flag for GPA calculation
ALTER TABLE "sms"."Subject" ADD COLUMN "isFourthSubject" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable: class roll number shown on transcripts / id cards
ALTER TABLE "sms"."Student" ADD COLUMN "rollNo" INTEGER;
