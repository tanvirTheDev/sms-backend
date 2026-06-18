/** @format */

import { prisma } from "../../lib/prisma";
// import { CreateAcademicYearBody } from "./schema";
import {
    CreateAcademicYearBody,
    UpdateAcademicYearBody,
    CreateCalendarEntryBody,
    UpdateCalendarEntryBody,
    CalendarQuery,
} from "./types";

// ─── Academic Year Service ─────────────────────────────────────

export const academicYearService = {
    async list(schoolId: string) {
        return prisma.academicYear.findMany({
            where: { schoolId },
            orderBy: { year: "desc" },
            select: {
                id: true,
                schoolId: true,
                name: true,
                year: true,
                gradingSystem: true,
                startDate: true,
                endDate: true,
                isCurrent: true,
                createdAt: true,
            },
        });
    },

    async getById(schoolId: string, id: string) {
        const academicYear = await prisma.academicYear.findFirst({
            where: { id, schoolId },
            select: {
                id: true,
                schoolId: true,
                name: true,
                year: true,
                gradingSystem: true,
                startDate: true,
                endDate: true,
                isCurrent: true,
                createdAt: true,
            },
        });

        if (!academicYear) throw new Error("ACADEMIC_YEAR_NOT_FOUND");
        return academicYear;
    },

    async create(schoolId: string, body: CreateAcademicYearBody) {
        // Check name uniqueness per school
        const nameExists = await prisma.academicYear.findUnique({
            where: { schoolId_name: { schoolId, name: body.name } },
        });
        if (nameExists) throw new Error("ACADEMIC_YEAR_NAME_CONFLICT");

        // Check year uniqueness per school — BD academic year = calendar year
        const yearExists = await prisma.academicYear.findUnique({
            where: { schoolId_year: { schoolId, year: body.year } },
        });
        if (yearExists) throw new Error("ACADEMIC_YEAR_CONFLICT");

        // If this is set as current, unset any existing current year
        if (body.isCurrent) {
            await prisma.academicYear.updateMany({
                where: { schoolId, isCurrent: true },
                data: { isCurrent: false },
            });
        }

        return prisma.academicYear.create({
            data: {
                schoolId,
                name: body.name,
                year: body.year,
                gradingSystem: body.gradingSystem,
                startDate: new Date(body.startDate),
                endDate: new Date(body.endDate),
                isCurrent: body.isCurrent ?? false,
            },
        });
    },

    async update(schoolId: string, id: string, body: UpdateAcademicYearBody) {
        const academicYear = await prisma.academicYear.findFirst({
            where: { id, schoolId },
        });
        if (!academicYear) throw new Error("ACADEMIC_YEAR_NOT_FOUND");

        // Check name conflict on rename
        if (body.name && body.name !== academicYear.name) {
            const existing = await prisma.academicYear.findUnique({
                where: { schoolId_name: { schoolId, name: body.name } },
            });
            if (existing) throw new Error("ACADEMIC_YEAR_NAME_CONFLICT");
        }

        // Check year conflict on change
        if (body.year && body.year !== academicYear.year) {
            const existing = await prisma.academicYear.findUnique({
                where: { schoolId_year: { schoolId, year: body.year } },
            });
            if (existing) throw new Error("ACADEMIC_YEAR_CONFLICT");
        }

        const updateData: any = { ...body };
        if (body.startDate) updateData.startDate = new Date(body.startDate);
        if (body.endDate) updateData.endDate = new Date(body.endDate);

        return prisma.academicYear.update({
            where: { id },
            data: updateData,
        });
    },

    async setCurrent(schoolId: string, id: string) {
        const academicYear = await prisma.academicYear.findFirst({
            where: { id, schoolId },
        });
        if (!academicYear) throw new Error("ACADEMIC_YEAR_NOT_FOUND");

        // Use transaction — unset all, then set this one
        await prisma.$transaction([
            prisma.academicYear.updateMany({
                where: { schoolId, isCurrent: true },
                data: { isCurrent: false },
            }),
            prisma.academicYear.update({
                where: { id },
                data: { isCurrent: true },
            }),
        ]);

        return { message: "Academic year set as current" };
    },

    async getCurrent(schoolId: string) {
        const academicYear = await prisma.academicYear.findFirst({
            where: { schoolId, isCurrent: true },
        });
        if (!academicYear) throw new Error("NO_CURRENT_ACADEMIC_YEAR");
        return academicYear;
    },
};

// ─── Calendar Service ──────────────────────────────────────────

export const calendarService = {
    async list(schoolId: string, query: CalendarQuery) {
        const where: any = { schoolId };

        if (query.month && query.year) {
            const start = new Date(query.year, query.month - 1, 1);
            const end = new Date(query.year, query.month, 0); // last day of month
            where.date = { gte: start, lte: end };
        } else if (query.year) {
            const start = new Date(query.year, 0, 1);
            const end = new Date(query.year, 11, 31);
            where.date = { gte: start, lte: end };
        }

        return prisma.schoolCalendar.findMany({
            where,
            orderBy: { date: "asc" },
            select: {
                id: true,
                date: true,
                title: true,
                type: true,
            },
        });
    },

    async create(schoolId: string, body: CreateCalendarEntryBody) {
        const date = new Date(body.date);

        // Check duplicate — same school, date and type
        const existing = await prisma.schoolCalendar.findUnique({
            where: {
                schoolId_date_type: {
                    schoolId,
                    date,
                    type: body.type,
                },
            },
        });
        if (existing) throw new Error("CALENDAR_ENTRY_CONFLICT");

        return prisma.schoolCalendar.create({
            data: { schoolId, date, title: body.title, type: body.type },
        });
    },

    async update(schoolId: string, id: string, body: UpdateCalendarEntryBody) {
        const entry = await prisma.schoolCalendar.findFirst({
            where: { id, schoolId },
        });
        if (!entry) throw new Error("CALENDAR_ENTRY_NOT_FOUND");

        const updateData: any = { ...body };
        if (body.date) updateData.date = new Date(body.date);

        return prisma.schoolCalendar.update({
            where: { id },
            data: updateData,
        });
    },

    async delete(schoolId: string, id: string) {
        const entry = await prisma.schoolCalendar.findFirst({
            where: { id, schoolId },
        });
        if (!entry) throw new Error("CALENDAR_ENTRY_NOT_FOUND");

        return prisma.schoolCalendar.delete({ where: { id } });
    },

    // Check if a given date is a holiday/closure — used by attendance module
    async isHoliday(schoolId: string, date: Date): Promise<boolean> {
        const entry = await prisma.schoolCalendar.findFirst({
            where: {
                schoolId,
                date,
                type: { in: ["HOLIDAY", "CLOSURE", "WEEKEND"] },
            },
        });
        return !!entry;
    },
};
