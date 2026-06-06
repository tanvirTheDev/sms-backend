/** @format */

import { z } from "zod";

// ─── Shared Params ──────────────────────────────────────────────

const schoolClassParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
    classId: z.string().cuid("Invalid classId"),
});

const routineIdParams = schoolClassParams.extend({
    id: z.string().cuid("Invalid routine id"),
});

// ─── Body ───────────────────────────────────────────────────────

/**
 * dayOfWeek: 0 = Sunday … 6 = Saturday
 * periodNo : 1-based period number (BD schools use "1st period", "2nd period" etc.)
 * startTime / endTime : "HH:mm" 24-hour format
 */
export const routineBodySchema = z.object({
    sectionId: z.string().cuid("Invalid sectionId").optional(),
    subjectId: z.string().cuid("Invalid subjectId"),
    teacherId: z.string().cuid("Invalid teacherId"),
    dayOfWeek: z
        .number({ message: "dayOfWeek is required" })
        .int()
        .min(0, "dayOfWeek must be 0–6")
        .max(6, "dayOfWeek must be 0–6"),
    periodNo: z
        .number({ message: "periodNo is required" })
        .int()
        .min(1, "periodNo must be >= 1"),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, 'startTime must be "HH:mm"'),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, 'endTime must be "HH:mm"'),
    room: z.string().max(50).optional(),
});

export type RoutineBody = z.infer<typeof routineBodySchema>;

// ─── Schemas ────────────────────────────────────────────────────

export const listRoutineSchema = z.object({
    params: schoolClassParams,
    query: z
        .object({
            sectionId: z.string().cuid().optional(),
            dayOfWeek: z.coerce.number().int().min(0).max(6).optional(),
        })
        .optional(),
});

export const createRoutineSchema = z.object({
    params: schoolClassParams,
    body: routineBodySchema,
});

export const updateRoutineSchema = z.object({
    params: routineIdParams,
    body: routineBodySchema.partial(),
});

export const deleteRoutineSchema = z.object({
    params: routineIdParams,
});
