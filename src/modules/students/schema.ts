/** @format */

import { z } from "zod";

// ─── Enum Schemas ────────────────────────────────────────────────

const GenderSchema = z.enum(["MALE", "FEMALE", "OTHER"]);
const ReligionSchema = z.enum([
    "ISLAM",
    "HINDUISM",
    "CHRISTIANITY",
    "BUDDHISM",
    "OTHER",
]);
const BloodGroupSchema = z.enum([
    "A_POSITIVE",
    "A_NEGATIVE",
    "B_POSITIVE",
    "B_NEGATIVE",
    "AB_POSITIVE",
    "AB_NEGATIVE",
    "O_POSITIVE",
    "O_NEGATIVE",
]);
const SubjectGroupSchema = z.enum([
    "SCIENCE",
    "HUMANITIES",
    "COMMERCE",
    "GENERAL",
    "DAKHIL_SCIENCE",
    "DAKHIL_GENERAL",
    "ALIM_SCIENCE",
    "ALIM_GENERAL",
    "NONE",
]);

// ─── Common Params ───────────────────────────────────────────────

const schoolIdParams = z.object({ schoolId: z.string().cuid() });
const studentIdParams = schoolIdParams.extend({
    id: z.string().cuid({ message: "studentI must be a valid cuid " }),
});
const studentPathParams = schoolIdParams.extend({
    studentId: z.string().cuid(),
});

// ══════════════════════════════════════════════════════════════
// STUDENT
// ══════════════════════════════════════════════════════════════

export const listStudentsSchema = z.object({
    params: schoolIdParams,
    query: z
        .object({
            page: z
                .string()
                .optional()
                .transform((v) => (v ? parseInt(v, 10) : 1))
                .pipe(z.number().int().min(1)),
            limit: z
                .string()
                .optional()
                .transform((v) => (v ? parseInt(v, 10) : 20))
                .pipe(z.number().int().min(1).max(100)),
            search: z.string().optional(),
            sectionId: z.string().cuid().optional(),
            classId: z.string().cuid().optional(),
            subjectGroup: SubjectGroupSchema.optional(),
            isActive: z
                .string()
                .optional()
                .transform((v) => {
                    if (v === "true") return true;
                    if (v === "false") return false;
                    return undefined;
                })
                .pipe(z.boolean().optional()),
        })
        .optional(),
});

export const getStudentSchema = z.object({
    params: studentIdParams,
});

export const createStudentSchema = z.object({
    params: schoolIdParams,
    body: z.object({
        name: z.string().min(2).max(100),
        nameBn: z.string().max(100).optional(),
        birthRegNo: z.string().max(50).optional(),
        nid: z.string().max(20).optional(),
        gender: GenderSchema,
        religion: ReligionSchema.optional(),
        bloodGroup: BloodGroupSchema.optional(),
        dateOfBirth: z
            .string()
            .date()
            .optional()
            .transform((v) => (v ? new Date(v) : undefined)),
        photo: z.string().url().optional(),
        address: z.string().max(500).optional(),
        sectionId: z
            .string()
            .cuid({ message: "sectionId must be a valid cuid" }),
        subjectGroup: SubjectGroupSchema.optional().default("NONE"),
        previousSchool: z.string().max(200).optional(),
        password: z.string().min(6).max(100),
        studentId: z.string().max(50).optional(),
    }),
});

export const updateStudentSchema = z.object({
    params: studentIdParams,
    body: z
        .object({
            name: z.string().min(2).max(100).optional(),
            nameBn: z.string().max(100).optional(),
            birthRegNo: z.string().max(50).optional(),
            nid: z.string().max(20).optional(),
            gender: GenderSchema.optional(),
            religion: ReligionSchema.optional(),
            bloodGroup: BloodGroupSchema.optional(),
            dateOfBirth: z
                .string()
                .date()
                .optional()
                .transform((v) => (v ? new Date(v) : undefined)),
            photo: z.string().url().optional(),
            address: z.string().max(500).optional(),
            sectionId: z.string().cuid().optional(),
            subjectGroup: SubjectGroupSchema.optional(),
            previousSchool: z.string().max(200).optional(),
        })
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field must be provided",
        }),
});

export const dropStudentSchema = z.object({
    params: studentIdParams,
    body: z.object({
        dropReason: z.string().min(5).max(500),
    }),
});

export const generateIdCardSchema = z.object({
    params: studentIdParams,
});

export const getResultCardSchema = z.object({
    params: studentPathParams,
    query: z.object({
        academicYearId: z.string().cuid().optional(),
    }),
});
