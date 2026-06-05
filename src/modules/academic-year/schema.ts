/** @format */

import { z } from "zod";
import { CalendarDayType, GradingSystem } from "../../generated/prisma/enums";
// import { GradingSystem, CalendarDayType } from "@prisma/client/";

// ─── Reusable ──────────────────────────────────────────────────

const schoolIdParam = z.object({
    schoolId: z.string().cuid("Invalid school ID"),
});

const resourceIdParam = z.object({
    id: z.string().cuid("Invalid ID"),
});

const currentYear = new Date().getFullYear();

// ══════════════════════════════════════════════════════════════
// ACADEMIC YEAR
// ══════════════════════════════════════════════════════════════

export const listAcademicYearsSchema = z.object({
    params: schoolIdParam,
});

export const getAcademicYearSchema = z.object({
    params: schoolIdParam.merge(resourceIdParam),
});

const academicYearBody = z.object({
    name: z.string().trim().min(1, "Name is required"),
    year: z
        .number({ message: "Year is required" })
        .int()
        .min(2000, "Year must be 2000 or later")
        .max(currentYear + 2, `Year cannot be more than ${currentYear + 2}`),
    gradingSystem: z.nativeEnum(GradingSystem).optional(),
    startDate: z.coerce.date({
        message: "Start date is required",
        error: "Invalid start date",
    }),
    endDate: z.coerce.date({
        message: "End date is required",
        error: "Invalid end date",
    }),
    isCurrent: z.boolean().optional().default(false),
});

export const createAcademicYearSchema = z.object({
    params: schoolIdParam,
    body: academicYearBody
        .refine((data) => data.endDate > data.startDate, {
            message: "End date must be after start date",
            path: ["endDate"],
        })
        .refine(
            (data) => {
                const startYear = data.startDate.getFullYear();
                const endYear = data.endDate.getFullYear();
                return endYear - startYear <= 1;
            },
            {
                message: "Academic year cannot span more than 2 calendar years",
                path: ["endDate"],
            },
        ),
});

export const updateAcademicYearSchema = z.object({
    params: schoolIdParam.merge(resourceIdParam),
    body: academicYearBody.partial().refine(
        (data) => {
            if (data.startDate && data.endDate) {
                return data.endDate > data.startDate;
            }
            return true;
        },
        {
            message: "End date must be after start date",
            path: ["endDate"],
        },
    ),
});
export const setCurrentAcademicYearSchema = z.object({
    params: schoolIdParam.merge(resourceIdParam),
});

// ══════════════════════════════════════════════════════════════
// CALENDAR
// ══════════════════════════════════════════════════════════════

export const listCalendarSchema = z.object({
    params: schoolIdParam,
    query: z
        .object({
            month: z.coerce
                .number()
                .int()
                .min(1, "Month must be between 1 and 12")
                .max(12, "Month must be between 1 and 12")
                .optional(),
            year: z.coerce
                .number()
                .int()
                .min(2000, "Year must be 2000 or later")
                .max(currentYear + 2)
                .optional(),
        })
        .refine(
            (data) => {
                // both must be provided together or neither
                const hasMonth = data.month !== undefined;
                const hasYear = data.year !== undefined;
                return hasMonth === hasYear;
            },
            { message: "month and year must be provided together" },
        ),
});

export const createCalendarEntrySchema = z.object({
    params: schoolIdParam,
    body: z.object({
        date: z.coerce.date({
            message: "Date is required",
            error: "Invalid date",
        }),
        title: z.string().trim().min(1, "Title is required").max(200),
        type: z.nativeEnum(CalendarDayType, {
            message: "Type is required",
        }),
    }),
});

export const updateCalendarEntrySchema = z.object({
    params: schoolIdParam.merge(resourceIdParam),
    body: createCalendarEntrySchema.shape.body.partial(),
});

export const deleteCalendarEntrySchema = z.object({
    params: schoolIdParam.merge(resourceIdParam),
});

// ─── Types ─────────────────────────────────────────────────────

export type CreateAcademicYearBody = z.infer<
    typeof createAcademicYearSchema
>["body"];
export type UpdateAcademicYearBody = z.infer<
    typeof updateAcademicYearSchema
>["body"];
export type ListCalendarQuery = z.infer<typeof listCalendarSchema>["query"];
export type CreateCalendarBody = z.infer<
    typeof createCalendarEntrySchema
>["body"];
export type UpdateCalendarBody = z.infer<
    typeof updateCalendarEntrySchema
>["body"];
