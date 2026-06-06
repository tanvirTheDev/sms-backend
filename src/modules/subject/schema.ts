/** @format */

import { z } from "zod";
import { SubjectGroup, Wing } from "../../generated/prisma/enums";
// import { Wing, SubjectGroup } from "../../generated/prisma";

// ─── Param Schemas ─────────────────────────────────────────────

const schoolParamsSchema = z.object({
    schoolId: z.string().min(1, "schoolId is required"),
});

const subjectParamsSchema = schoolParamsSchema.extend({
    id: z.string().min(1, "id is required"),
});

const classSubjectParamsSchema = schoolParamsSchema.extend({
    classId: z.string().min(1, "classId is required"),
});

const classSubjectResourceParamsSchema = classSubjectParamsSchema.extend({
    id: z.string().min(1, "id is required"),
});

// ─── Subject Body ──────────────────────────────────────────────

const subjectBodySchema = z
    .object({
        name: z
            .string()
            .min(1, "Subject name is required")
            .max(100, "Subject name too long"),
        nameBn: z.string().max(100, "Bangla name too long").optional(),
        code: z.string().max(20, "Subject code too long").optional(),
        wing: z.nativeEnum(Wing, { error: "Invalid wing value" }),

        subjectGroup: z
            .nativeEnum(SubjectGroup, { error: "Invalid subject group" })
            .default(SubjectGroup.NONE),
        isOptional: z.boolean().default(false),
        isCompulsory: z.boolean().default(false),
        fullMarks: z
            .number({ message: "fullMarks is required" })
            .int("fullMarks must be an integer")
            .min(1, "fullMarks must be at least 1")
            .max(200, "fullMarks cannot exceed 200"),
        passMarks: z
            .number({ message: "passMarks is required" })
            .int("passMarks must be an integer")
            .min(1, "passMarks must be at least 1"),
        theoryMarks: z
            .number()
            .int("theoryMarks must be an integer")
            .min(0)
            .optional(),
        practicalMarks: z
            .number()
            .int("practicalMarks must be an integer")
            .min(0)
            .optional(),
        practicalPassMarks: z
            .number()
            .int("practicalPassMarks must be an integer")
            .min(0)
            .optional(),
    })
    .refine((data) => data.passMarks <= data.fullMarks, {
        message: "passMarks cannot exceed fullMarks",
        path: ["passMarks"],
    })
    .refine(
        (data) => {
            // If theory and practical marks are given, they must add up to fullMarks
            if (
                data.theoryMarks !== undefined &&
                data.practicalMarks !== undefined
            ) {
                return (
                    data.theoryMarks + data.practicalMarks === data.fullMarks
                );
            }
            return true;
        },
        {
            message: "theoryMarks + practicalMarks must equal fullMarks",
            path: ["theoryMarks"],
        },
    )
    .refine(
        (data) => {
            // practicalPassMarks only valid if practicalMarks exists
            if (
                data.practicalPassMarks !== undefined &&
                data.practicalMarks === undefined
            ) {
                return false;
            }
            return true;
        },
        {
            message: "practicalPassMarks requires practicalMarks to be set",
            path: ["practicalPassMarks"],
        },
    );

// ─── ClassSubject Body ─────────────────────────────────────────

const classSubjectBodySchema = z.object({
    subjectId: z.string().min(1, "subjectId is required"),
    teacherId: z.string().optional().nullable(),
});

// ─── Query Schemas ─────────────────────────────────────────────

const listSubjectsQuerySchema = z.object({
    wing: z.nativeEnum(Wing, { error: "Invalid wing" }).optional(),
    subjectGroup: z
        .nativeEnum(SubjectGroup, { error: "Invalid subject group" })
        .optional(),
});
// ══════════════════════════════════════════════════════════════
// SUBJECT SCHEMAS
// ══════════════════════════════════════════════════════════════

export const listSubjectsSchema = z.object({
    params: schoolParamsSchema,
    query: listSubjectsQuerySchema,
});

export const getSubjectSchema = z.object({
    params: subjectParamsSchema,
});

export const createSubjectSchema = z.object({
    params: schoolParamsSchema,
    body: subjectBodySchema,
});

export const updateSubjectSchema = z.object({
    params: subjectParamsSchema,
    body: subjectBodySchema
        .partial()
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field is required to update",
        }),
});

export const deleteSubjectSchema = z.object({
    params: subjectParamsSchema,
});

// ══════════════════════════════════════════════════════════════
// CLASS SUBJECT SCHEMAS
// ══════════════════════════════════════════════════════════════

export const listClassSubjectsSchema = z.object({
    params: classSubjectParamsSchema,
});

export const assignSubjectSchema = z.object({
    params: classSubjectParamsSchema,
    body: classSubjectBodySchema,
});

export const removeSubjectSchema = z.object({
    params: classSubjectResourceParamsSchema,
});

// ─── Inferred Types ────────────────────────────────────────────

export type CreateSubjectBody = z.infer<typeof subjectBodySchema>;
export type UpdateSubjectBody = Partial<CreateSubjectBody>;
export type ClassSubjectBody = z.infer<typeof classSubjectBodySchema>;
