/** @format */

import { prisma } from "../../lib/prisma";
import sendSms from "../../utils/sendSMS";

// ─── Shared quota + recipient-resolution helpers ──────────────────

interface GuardianRecipient {
    studentId: string;
    phone: string;
}

// Pulls every guardian phone for a set of students in one query,
// flattened to one row per (student, guardian) pair — a student
// with 2 guardians produces 2 recipients, matching "all guardians
// of each student" requirement.
async function resolveGuardianRecipients(
    studentIds: string[],
): Promise<GuardianRecipient[]> {
    if (studentIds.length === 0) return [];

    const guardians = await prisma.studentGuardian.findMany({
        where: { studentId: { in: studentIds } },
        select: { studentId: true, phone: true },
    });

    return guardians.map((g) => ({ studentId: g.studentId, phone: g.phone }));
}

// Loads the school's subscription quota state. Schools without a
// subscription row are treated as having zero quota — fail closed,
// never send SMS that no subscription is paying for.
async function getRemainingSmsQuota(schoolId: string): Promise<number> {
    const subscription = await prisma.subscription.findUnique({
        where: { schoolId },
        select: { smsQuota: true, smsUsed: true },
    });

    if (!subscription) return 0;
    return Math.max(0, subscription.smsQuota - subscription.smsUsed);
}

async function incrementSmsUsed(
    schoolId: string,
    count: number,
): Promise<void> {
    if (count <= 0) return;

    await prisma.subscription.update({
        where: { schoolId },
        data: { smsUsed: { increment: count } },
    });
}

// Sends to each recipient up to the remaining quota, writes one
// SmsLog row per recipient (SENT/FAILED based on the actual gateway
// result, or FAILED with no send attempt once quota runs out), and
// increments smsUsed by the number of successful sends only.
//
// Returns nothing — failures are logged to SmsLog and console, never
// thrown, so a notification batch can never roll back the schedule
// publish / result publish that triggered it.
async function dispatchAndLog(
    schoolId: string,
    type: "EXAM_SCHEDULE" | "RESULT",
    message: string,
    recipients: GuardianRecipient[],
): Promise<void> {
    if (recipients.length === 0) return;

    let remainingQuota = await getRemainingSmsQuota(schoolId);
    let successCount = 0;

    for (const recipient of recipients) {
        if (remainingQuota <= 0) {
            // Quota exhausted mid-batch — log the rest as FAILED so
            // there's a record of who was supposed to be notified,
            // but never call the gateway for them.
            await prisma.smsLog.create({
                data: {
                    schoolId,
                    phone: recipient.phone,
                    message,
                    type,
                    status: "FAILED",
                    studentId: recipient.studentId,
                },
            });
            continue;
        }

        const sent = await sendSms(recipient.phone, message);

        await prisma.smsLog.create({
            data: {
                schoolId,
                phone: recipient.phone,
                message,
                type,
                status: sent ? "SENT" : "FAILED",
                studentId: recipient.studentId,
                sentAt: sent ? new Date() : null,
            },
        });

        if (sent) {
            successCount += 1;
            remainingQuota -= 1;
        }
    }

    await incrementSmsUsed(schoolId, successCount);
}

// ─── Exam Schedule Notification ────────────────────────────────────

export async function sendExamScheduleSms(schoolId: string, examId: string) {
    const schedule = await prisma.examSchedule.findFirst({
        where: { id: examId, schoolId },
        select: { name: true, examType: true, startDate: true, classId: true },
    });
    if (!schedule) return;

    const students = await prisma.student.findMany({
        where: {
            schoolId,
            isActive: true,
            section: { classId: schedule.classId },
        },
        select: { id: true },
    });
    if (students.length === 0) return;

    const recipients = await resolveGuardianRecipients(
        students.map((s) => s.id),
    );

    const formattedDate = schedule.startDate.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
    const message = `${schedule.name} starts on ${formattedDate}. Please check the school portal for the full routine.`;

    await dispatchAndLog(schoolId, "EXAM_SCHEDULE", message, recipients);
}

// ─── Result Published Notification ────────────────────────────────

export async function sendResultPublishedSms(schoolId: string, examId: string) {
    const schedule = await prisma.examSchedule.findFirst({
        where: { id: examId, schoolId },
        select: { name: true },
    });
    if (!schedule) return;

    // Distinct students who actually have a result on this exam —
    // not every student in the class is guaranteed to have one
    // (transfers, absentees with no row, etc.).
    const results = await prisma.examResult.findMany({
        where: { examScheduleId: examId },
        select: { studentId: true },
        distinct: ["studentId"],
    });
    if (results.length === 0) return;

    const recipients = await resolveGuardianRecipients(
        results.map((r) => r.studentId),
    );

    const message = `Results for ${schedule.name} have been published. Please check the school portal or contact the school office.`;

    await dispatchAndLog(schoolId, "RESULT", message, recipients);
}
