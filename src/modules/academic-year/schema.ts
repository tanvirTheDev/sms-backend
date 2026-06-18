/** @format */

import { z } from "zod";
import { CalendarDayType, GradingSystem } from "../../generated/prisma/enums";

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

// schema.ts — academicYearBody actually transforms to Date
const academicYearBody = z.object({
    name: z.string(),
    year: z.number(),
    gradingSystem: z.enum(["GPA_5", "GPA_4", "COMPETENCY"]),
    startDate: z
        .string()
        .date()
        .transform((v) => new Date(v)), // → Date
    endDate: z
        .string()
        .date()
        .transform((v) => new Date(v)), // → Date
    isCurrent: z.boolean(),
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

// ─── Types ─────────────────────────────────────────────────────

export type CreateAcademicYearBody = z.infer<
    typeof createAcademicYearSchema
>["body"];
export type UpdateAcademicYearBody = z.infer<
    typeof updateAcademicYearSchema
>["body"];
