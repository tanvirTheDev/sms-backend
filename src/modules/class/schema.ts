/** @format */

import { z } from "zod";

// ─── Param Schemas ─────────────────────────────────────────────

const schoolParamsSchema = z.object({
    schoolId: z.string().min(1, "schoolId is required"),
});

const classParamsSchema = schoolParamsSchema.extend({
    id: z.string().min(1, "id is required"),
});

const sectionParamsSchema = schoolParamsSchema.extend({
    classId: z.string().min(1, "classId is required"),
});

const sectionResourceParamsSchema = sectionParamsSchema.extend({
    id: z.string().min(1, "id is required"),
});

// ─── Class Body ────────────────────────────────────────────────

const classBodySchema = z.object({
    schoolWingId: z.string().min(1, "schoolWingId is required"),
    academicYearId: z.string().min(1, "academicYearId is required"),
    name: z
        .string()
        .min(1, "Class name is required")
        .max(50, "Class name too long"),
    orderIndex: z
        .number({ message: "orderIndex is required" })
        .int("orderIndex must be an integer")
        .min(1, "orderIndex must be at least 1"),
});

// ─── Section Body ──────────────────────────────────────────────

const sectionBodySchema = z.object({
    name: z
        .string()
        .min(1, "Section name is required")
        .max(20, "Section name too long"),
    capacity: z
        .number()
        .int("Capacity must be an integer")
        .min(1, "Capacity must be at least 1")
        .max(200, "Capacity cannot exceed 200")
        .default(50),
});

// ─── Query Schema ──────────────────────────────────────────────

const listClassesQuerySchema = z.object({
    academicYearId: z.string().optional(),
    wingId: z.string().optional(),
});

// ══════════════════════════════════════════════════════════════
// CLASS SCHEMAS
// ══════════════════════════════════════════════════════════════

export const listClassesSchema = z.object({
    params: schoolParamsSchema,
    query: listClassesQuerySchema,
});

export const getClassSchema = z.object({
    params: classParamsSchema,
});

export const createClassSchema = z.object({
    params: schoolParamsSchema,
    body: classBodySchema,
});

export const updateClassSchema = z.object({
    params: classParamsSchema,
    body: classBodySchema
        .partial()
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field is required to update",
        }),
});

export const deleteClassSchema = z.object({
    params: classParamsSchema,
});

// ══════════════════════════════════════════════════════════════
// SECTION SCHEMAS
// ══════════════════════════════════════════════════════════════

export const listSectionsSchema = z.object({
    params: sectionParamsSchema,
});

export const createSectionSchema = z.object({
    params: sectionParamsSchema,
    body: sectionBodySchema,
});

export const updateSectionSchema = z.object({
    params: sectionResourceParamsSchema,
    body: sectionBodySchema
        .partial()
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field is required to update",
        }),
});

export const deleteSectionSchema = z.object({
    params: sectionResourceParamsSchema,
});

// ─── Inferred Types ────────────────────────────────────────────

export type CreateClassBody = z.infer<typeof classBodySchema>;
export type UpdateClassBody = Partial<CreateClassBody>;
export type CreateSectionBody = z.infer<typeof sectionBodySchema>;
export type UpdateSectionBody = Partial<CreateSectionBody>;
