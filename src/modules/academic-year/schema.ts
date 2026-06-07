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

const academicYearBody = z.object({
    name: z.string().trim().min(1, "Name is required"),
    year: z
        .number({ message: "Year is required" })
        .int()
        .min(2000, "Year must be 2000 or later")
        .max(currentYear + 2, `Year cannot be more than ${currentYear + 2}`),
    gradingSystem: z.nativeEnum(GradingSystem).optional(),
    startDate: z.coerce
        .date()
        .refine((d) => !isNaN(d.getTime()), { message: "Invalid start date" }),
    endDate: z.coerce
        .date()
        .refine((d) => !isNaN(d.getTime()), { message: "Invalid end date" }),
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

// ─── Types ─────────────────────────────────────────────────────

export type CreateAcademicYearBody = z.infer<
    typeof createAcademicYearSchema
>["body"];
export type UpdateAcademicYearBody = z.infer<
    typeof updateAcademicYearSchema
>["body"];
