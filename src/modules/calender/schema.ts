/** @format */

import { z } from "zod";
import { CalendarDayType } from "../../generated/prisma/enums";

// ─── Reusable ──────────────────────────────────────────────────

const schoolIdParam = z.object({
    schoolId: z.string().cuid("Invalid school ID"),
});

const resourceIdParam = z.object({
    id: z.string().cuid("Invalid ID"),
});

const currentYear = new Date().getFullYear();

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

export type ListCalendarQuery = z.infer<typeof listCalendarSchema>["query"];
export type CreateCalendarBody = z.infer<
    typeof createCalendarEntrySchema
>["body"];
export type UpdateCalendarBody = z.infer<
    typeof updateCalendarEntrySchema
>["body"];
