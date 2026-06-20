/** @format */
import { prisma } from "../../lib/prisma";
import { AttendanceMode } from "../../generated/prisma/enums";
import { BulkStudentAttendanceInput } from "../students/types";

// ─── Attendance settings ────────────────────────────────────────

async function getAttendanceSettings(schoolId: string) {
    const settings = await prisma.schoolSettings.findUnique({
        where: { schoolId },
        select: {
            attendanceMode: true,
            lateThresholdMinutes: true,
            smsOnAbsence: true,
            notifyAbsence: true,
        },
    });

    return {
        attendanceMode: settings?.attendanceMode ?? AttendanceMode.MANUAL,
        lateThresholdMinutes: settings?.lateThresholdMinutes ?? 15,
        smsOnAbsence: settings?.smsOnAbsence ?? true,
        notifyAbsence: settings?.notifyAbsence ?? true,
    };
}

// ─── Late-arrival helpers ────────────────────────────────────────
// Only relevant once arrivalTime starts coming in from QR/biometric
// devices — manual entry (the only mode wired today) never triggers
// auto-LATE detection; staff pick the status directly.

function minutesSinceMidnight(time: string): number {
    const [h, m] = time.split(":").map(Number);
    return h * 60 + m;
}

// Resolves "school start time" from the earliest Routine period for
// this section's class on the given day-of-week. Returns null if no
// routine exists yet for that day — callers should skip auto-LATE
// detection rather than guess a default start time.
async function resolveSchoolStartTime(
    sectionId: string,
    dayOfWeek: number,
): Promise<string | null> {
    const section = await prisma.section.findUnique({
        where: { id: sectionId },
        select: { classId: true },
    });
    if (!section) return null;

    const earliestRoutine = await prisma.routine.findFirst({
        where: {
            classId: section.classId,
            dayOfWeek,
            OR: [{ sectionId }, { sectionId: null }],
        },
        orderBy: { startTime: "asc" },
        select: { startTime: true },
    });

    return earliestRoutine?.startTime ?? null;
}

// ══════════════════════════════════════════════════════════════
// STUDENT ATTENDANCE SERVICE
// ══════════════════════════════════════════════════════════════

export const studentAttendanceService = {
    async list(
        schoolId: string,
        query: {
            sectionId: string;
            date?: string;
            month?: number;
            year?: number;
        },
    ) {
        const { sectionId, date, month, year } = query;

        const section = await prisma.section.findFirst({
            where: { id: sectionId, class: { schoolWing: { schoolId } } },
        });
        if (!section) throw new Error("SECTION_NOT_FOUND");

        const where: any = { sectionId };

        if (date) {
            const d = new Date(date);
            where.date = d;
        } else if (month && year) {
            where.date = {
                gte: new Date(year, month - 1, 1),
                lt: new Date(year, month, 1),
            };
        }

        return prisma.studentAttendance.findMany({
            where,
            select: {
                studentId: true,
                date: true,
                status: true,
                note: true,
            },
            orderBy: { date: "desc" },
        });
    },

    // Frontend-facing — lets the UI know which entry mode is active
    // (e.g. show a QR scanner vs a plain checkbox grid).
    async getSettings(schoolId: string) {
        return getAttendanceSettings(schoolId);
    },

    async bulkCreate(
        schoolId: string,
        input: Omit<BulkStudentAttendanceInput, "records"> & {
            source?: AttendanceMode;
            records: (BulkStudentAttendanceInput["records"][number] & {
                arrivalTime?: string; // "HH:mm"
            })[];
        },
    ) {
        const { sectionId, date, records } = input;

        const section = await prisma.section.findFirst({
            where: { id: sectionId, class: { schoolWing: { schoolId } } },
        });
        if (!section) throw new Error("SECTION_NOT_FOUND");

        const settings = await getAttendanceSettings(schoolId);

        // ── 7. Attendance mode gate ─────────────────────────────
        // Manual entry is always allowed (admin override). A device
        // integration submitting "qr"/"biometric" is rejected if the
        // school hasn't enabled that mode.
        const source = input.source ?? "manual";
        if (
            source === AttendanceMode.QR_CODE &&
            settings.attendanceMode !== AttendanceMode.QR_CODE
        ) {
            throw new Error("QR_NOT_ENABLED");
        }
        if (
            source === AttendanceMode.BIOMETRIC &&
            settings.attendanceMode !== AttendanceMode.BIOMETRIC
        ) {
            throw new Error("BIOMETRIC_NOT_ENABLED");
        }

        const attendanceDate = new Date(date);

        // ── 6. Late-arrival auto-detection ──────────────────────
        // Only runs for non-manual sources that actually send arrivalTime.
        // One school-start-time resolution per batch (same date/section
        // for the whole submission), not per record.
        let schoolStartTime: string | null = null;
        if (source !== "manual") {
            schoolStartTime = await resolveSchoolStartTime(
                sectionId,
                attendanceDate.getDay(), // 0=Sunday…6=Saturday — matches Routine.dayOfWeek
            );
        }

        const resolvedRecords = records.map((r: any) => {
            let status = r.status;

            if (
                source !== "manual" &&
                schoolStartTime &&
                r.arrivalTime &&
                status !== "ABSENT" &&
                status !== "LEAVE"
            ) {
                const arrivalMinutes = minutesSinceMidnight(r.arrivalTime);
                const startMinutes = minutesSinceMidnight(schoolStartTime);
                if (
                    arrivalMinutes >
                    startMinutes + settings.lateThresholdMinutes
                ) {
                    status = "LATE";
                }
            }

            return { ...r, resolvedStatus: status };
        });

        await prisma.$transaction(
            resolvedRecords.map((r) =>
                prisma.studentAttendance.upsert({
                    where: {
                        studentId_date: {
                            studentId: r.studentId,
                            date: attendanceDate,
                        },
                    },
                    update: { status: r.resolvedStatus, note: r.note },
                    create: {
                        studentId: r.studentId,
                        sectionId,
                        date: attendanceDate,
                        status: r.resolvedStatus,
                        note: r.note,
                        takenBy: "system", // pre-existing TODO — should be req.user.id
                    },
                }),
            ),
        );

        // ── 8. SMS on absence ────────────────────────────────────
        // Requires BOTH smsOnAbsence and notifyAbsence — see the
        // schema-redundancy note above this file.
        let smsQueued = 0;
        const absentStudentIds = resolvedRecords
            .filter((r) => r.resolvedStatus === "ABSENT")
            .map((r) => r.studentId);

        if (
            settings.smsOnAbsence &&
            settings.notifyAbsence &&
            absentStudentIds.length > 0
        ) {
            const students = await prisma.student.findMany({
                where: { id: { in: absentStudentIds } },
                select: {
                    id: true,
                    name: true,
                    guardians: { select: { phone: true, isEmergency: true } },
                },
            });

            const subscription = await prisma.subscription.findUnique({
                where: { schoolId },
                select: { smsQuota: true, smsUsed: true },
            });
            const quotaRemaining = subscription
                ? subscription.smsQuota - subscription.smsUsed
                : 0;

            if (quotaRemaining <= 0) {
                console.warn(
                    `[smsOnAbsence] SMS quota exhausted for school ${schoolId} — skipping ${students.length} absence notifications`,
                );
            } else {
                const logsToCreate = students
                    .map((s) => {
                        const guardian =
                            s.guardians.find((g) => g.isEmergency) ??
                            s.guardians[0];
                        if (!guardian?.phone) return null;
                        return {
                            schoolId,
                            phone: guardian.phone,
                            message: `আপনার সন্তান ${s.name} আজ বিদ্যালয়ে অনুপস্থিত ছিল।`,
                            type: "ATTENDANCE" as const,
                            status: "PENDING" as const,
                            studentId: s.id,
                        };
                    })
                    .filter(
                        (log): log is NonNullable<typeof log> => log !== null,
                    )
                    .slice(0, quotaRemaining); // never queue past remaining quota

                if (logsToCreate.length > 0) {
                    await prisma.$transaction([
                        prisma.smsLog.createMany({ data: logsToCreate }),
                        prisma.subscription.update({
                            where: { schoolId },
                            data: {
                                smsUsed: { increment: logsToCreate.length },
                            },
                        }),
                    ]);
                    smsQueued = logsToCreate.length;
                }
            }
        }

        return {
            saved: resolvedRecords.length,
            lateAutoDetected: resolvedRecords.filter(
                (r, i) =>
                    r.resolvedStatus === "LATE" && records[i].status !== "LATE",
            ).length,
            smsQueued,
        };
    },

    async monthlyReport(
        schoolId: string,
        sectionId: string,
        month: number,
        year: number,
    ) {
        const section = await prisma.section.findFirst({
            where: { id: sectionId, class: { schoolWing: { schoolId } } },
        });
        if (!section) throw new Error("SECTION_NOT_FOUND");

        const students = await prisma.student.findMany({
            where: { sectionId, isActive: true },
            select: { id: true, name: true },
        });

        const from = new Date(year, month - 1, 1);
        const to = new Date(year, month, 1);

        const attendances = await prisma.studentAttendance.findMany({
            where: {
                sectionId,
                date: { gte: from, lt: to },
            },
            select: { studentId: true, status: true },
        });

        return students.map((student) => {
            const records = attendances.filter(
                (a) => a.studentId === student.id,
            );
            const totalPresent = records.filter(
                (r) => r.status === "PRESENT",
            ).length;
            const totalAbsent = records.filter(
                (r) => r.status === "ABSENT",
            ).length;
            const totalLate = records.filter((r) => r.status === "LATE").length;
            const total = records.length;

            return {
                studentId: student.id,
                studentName: student.name,
                totalPresent,
                totalAbsent,
                totalLate,
                attendancePercentage:
                    total > 0
                        ? Math.round((totalPresent / total) * 100 * 100) / 100
                        : 0,
            };
        });
    },
};
