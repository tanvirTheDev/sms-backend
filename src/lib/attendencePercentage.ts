/** @format */

import { prisma } from "./prisma";

// src/lib/attendance.ts

export async function getStudentAttendancePercent(
    studentId: string,
    sectionId: string,
    academicYearId: string,
): Promise<number> {
    // Get the academic year date range
    const academicYear = await prisma.academicYear.findUnique({
        where: { id: academicYearId },
        select: { startDate: true, endDate: true },
    });
    if (!academicYear) return 0;

    // Count total school days (non-holiday, non-weekend) in the date range
    // Using StudentAttendance records as the source of truth —
    // a day exists in the table only if attendance was taken
    const totalDays = await prisma.studentAttendance.count({
        where: {
            sectionId,
            studentId: { not: undefined }, // any student in section
            date: {
                gte: academicYear.startDate,
                lte: academicYear.endDate,
            },
        },
        // Distinct dates = actual school days attendance was taken
    });

    // Better approach — count distinct dates for section
    const distinctDates = await prisma.$queryRaw<{ count: bigint }[]>`
        SELECT COUNT(DISTINCT date) as count
        FROM "StudentAttendance"
        WHERE "sectionId" = ${sectionId}
          AND date >= ${academicYear.startDate}
          AND date <= ${academicYear.endDate}
    `;
    const schoolDays = Number(distinctDates[0]?.count ?? 0);
    if (schoolDays === 0) return 100; // no records yet → don't block

    // Count this student's present + late days
    const presentDays = await prisma.studentAttendance.count({
        where: {
            studentId,
            sectionId,
            status: { in: ["PRESENT", "LATE"] }, // LATE counts as present in BD
            date: {
                gte: academicYear.startDate,
                lte: academicYear.endDate,
            },
        },
    });

    return Math.round((presentDays / schoolDays) * 100);
}
