/** @format */

import { prisma } from "../../lib/prisma";
import {
    CreateCalendarEntryBody,
    UpdateCalendarEntryBody,
    CalendarQuery,
} from "./types";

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
