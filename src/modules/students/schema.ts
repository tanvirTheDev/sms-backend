/** @format */

import { z } from "zod";

// ─── Enum schemas ─────────────────────────────────────────────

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

// ─── Params ───────────────────────────────────────────────────

const schoolIdParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
});

const resourceParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
    id: z.string().cuid("Invalid student id"),
});

// ─── Query coercers ───────────────────────────────────────────

const pageQuery = z
    .string()
    .optional()
    .default("1")
    .transform((v) => parseInt(v, 10))
    .pipe(z.number().int().min(1));

const limitQuery = z
    .string()
    .optional()
    .default("20")
    .transform((v) => parseInt(v, 10))
    .pipe(z.number().int().min(1).max(100));

const booleanQuery = z
    .string()
    .optional()
    .transform((v) => {
        if (v === "true") return true;
        if (v === "false") return false;
        return undefined;
    });

const optionalDate = z
    .string()
    .date("Must be YYYY-MM-DD")
    .optional()
    .transform((v) => (v ? new Date(v) : undefined));

// ─── Body shapes ──────────────────────────────────────────────
// photo is NOT accepted in the body — the controller sets it
// after Cloudinary upload. This prevents arbitrary URL injection.

const createStudentShape = z.object({
    name: z.string().min(2).max(100).trim(),
    nameBn: z.string().max(100).trim().optional(),
    birthRegNo: z.string().max(50).optional(),
    nid: z.string().max(20).optional(),
    gender: GenderSchema,
    religion: ReligionSchema.optional(),
    bloodGroup: BloodGroupSchema.optional(),
    dateOfBirth: optionalDate,
    address: z.string().max(500).optional(),
    sectionId: z.string().cuid("Invalid sectionId"),
    rollNo: z.number().int("rollNo must be an integer").min(1).optional(),
    subjectGroup: SubjectGroupSchema.optional(),
    previousSchool: z.string().max(200).optional(),
    password: z.string().min(6, "Password must be at least 6 characters"),
});

const updateStudentShape = z.object({
    name: z.string().min(2).max(100).trim().optional(),
    nameBn: z.string().max(100).trim().optional(),
    birthRegNo: z.string().max(50).optional(),
    nid: z.string().max(20).optional(),
    boardRollNo: z.string().max(30).optional(),
    boardRegNo: z.string().max(30).optional(),
    gender: GenderSchema.optional(),
    religion: ReligionSchema.optional(),
    bloodGroup: BloodGroupSchema.optional(),
    dateOfBirth: optionalDate,
    address: z.string().max(500).optional(),
    sectionId: z.string().cuid("Invalid sectionId").optional(),
    rollNo: z.number().int("rollNo must be an integer").min(1).nullable().optional(),
    subjectGroup: SubjectGroupSchema.optional(),
    previousSchool: z.string().max(200).optional(),
});

// ─── Exported schemas ─────────────────────────────────────────

export const listStudentsSchema = z.object({
    params: schoolIdParams,
    query: z.object({
        page: pageQuery,
        limit: limitQuery,
        search: z.string().optional(),
        sectionId: z.string().cuid().optional(),
        classId: z.string().cuid().optional(),
        subjectGroup: SubjectGroupSchema.optional(),
        isActive: booleanQuery,
    }),
});

export const getStudentSchema = z.object({
    params: resourceParams,
});

export const createStudentSchema = z.object({
    params: schoolIdParams,
    body: createStudentShape,
});

export const updateStudentSchema = z.object({
    params: resourceParams,
    body: updateStudentShape.refine((d) => Object.keys(d).length > 0, {
        message: "At least one field must be provided",
    }),
});

export const dropStudentSchema = z.object({
    params: resourceParams,
    body: z.object({
        dropReason: z.string().min(3, "Drop reason is required").max(500),
    }),
});

export const generateIdCardSchema = z.object({
    params: resourceParams,
});

export const bulkIdCardSchema = z.object({
    params: schoolIdParams,
    query: z.object({
        sectionId: z.string().cuid("Invalid sectionId"),
    }),
});

export const getStudentQrSchema = z.object({
    params: resourceParams,
});

// ─── Inferred types ───────────────────────────────────────────

export type CreateStudentBody = z.infer<typeof createStudentSchema>["body"];
export type UpdateStudentBody = z.infer<typeof updateStudentSchema>["body"];
export type DropStudentBody = z.infer<typeof dropStudentSchema>["body"];
export type ListStudentsQuery = z.infer<typeof listStudentsSchema>["query"];
