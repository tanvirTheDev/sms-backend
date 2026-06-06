/** @format */
import { prisma } from "../../lib/prisma";
import { BulkStudentAttendanceInput } from "../students/types";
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

        // Verify section belongs to school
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

    async bulkCreate(schoolId: string, input: BulkStudentAttendanceInput) {
        const { sectionId, date, records } = input;

        const section = await prisma.section.findFirst({
            where: { id: sectionId, class: { schoolWing: { schoolId } } },
        });
        if (!section) throw new Error("SECTION_NOT_FOUND");

        const attendanceDate = new Date(date);

        await prisma.$transaction(
            records.map((r) =>
                prisma.studentAttendance.upsert({
                    where: {
                        studentId_date: {
                            studentId: r.studentId,
                            date: attendanceDate,
                        },
                    },
                    update: { status: r.status, note: r.note },
                    create: {
                        studentId: r.studentId,
                        sectionId,
                        date: attendanceDate,
                        status: r.status,
                        note: r.note,
                        takenBy: "system", // should be replaced with req.user.id
                    },
                }),
            ),
        );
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
