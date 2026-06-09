/** @format */
import { prisma } from "../../lib/prisma";

import { BulkStaffAttendanceInput, ListStaffAttendanceQuery } from "./types";
import { Prisma } from "../../generated/prisma/client";

// ══════════════════════════════════════════════════════════════
// STAFF ATTENDANCE SERVICE
// ══════════════════════════════════════════════════════════════

export const staffAttendanceService = {
    async list(schoolId: string, query: ListStaffAttendanceQuery) {
        const { date, month, year, staffId } = query;

        const where: Prisma.StaffAttendanceWhereInput = {
            staff: { schoolId },
        };

        if (staffId) where.staffId = staffId;

        if (date) {
            where.date = new Date(date);
        } else if (month && year) {
            where.date = {
                gte: new Date(year, month - 1, 1),
                lt: new Date(year, month, 1),
            };
        } else if (year) {
            where.date = {
                gte: new Date(year, 0, 1),
                lt: new Date(year + 1, 0, 1),
            };
        }

        return prisma.staffAttendance.findMany({
            where,
            select: {
                id: true,
                staffId: true,
                date: true,
                status: true,
                note: true,
            },
            orderBy: { date: "desc" },
        });
    },

    async bulkCreate(schoolId: string, input: BulkStaffAttendanceInput) {
        const { date, records } = input;

        // Verify all staffIds belong to this school
        const staffIds = records.map((r) => r.staffId);
        const validStaff = await prisma.staff.findMany({
            where: { id: { in: staffIds }, schoolId },
            select: { id: true },
        });

        const validIds = new Set(validStaff.map((s) => s.id));
        const invalidIds = staffIds.filter((id) => !validIds.has(id));
        if (invalidIds.length > 0) {
            throw new Error(`STAFF_NOT_FOUND: ${invalidIds.join(", ")}`);
        }

        const attendanceDate = new Date(date);

        await prisma.$transaction(
            records.map((r) =>
                prisma.staffAttendance.upsert({
                    where: {
                        staffId_date: {
                            staffId: r.staffId,
                            date: attendanceDate,
                        },
                    },
                    update: { status: r.status, note: r.note },
                    create: {
                        staffId: r.staffId,
                        date: attendanceDate,
                        status: r.status,
                        note: r.note,
                    },
                }),
            ),
        );
    },
};
