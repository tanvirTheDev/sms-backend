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
const AttendanceStatusSchema = z.enum(["PRESENT", "ABSENT", "LATE", "LEAVE"]);
const PromotionStatusSchema = z.enum([
    "PROMOTED",
    "FAILED",
    "DROPPED",
    "TRANSFERRED",
    "DETAINED",
]);
const GuardianRelationSchema = z.enum([
    "FATHER",
    "MOTHER",
    "GRANDFATHER",
    "GRANDMOTHER",
    "UNCLE",
    "AUNT",
    "ELDER_SIBLING",
    "LOCAL_GUARDIAN",
    "OTHER",
]);
const TransferStatusSchema = z.enum(["ISSUED", "RECEIVED", "CANCELLED"]);

// ─── Common Params ───────────────────────────────────────────────

const schoolIdParams = z.object({ schoolId: z.string().cuid() });
const studentIdParams = schoolIdParams.extend({ id: z.string().cuid() });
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
        .optional()
        .default({}),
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
        sectionId: z.string().cuid(),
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

// ══════════════════════════════════════════════════════════════
// GUARDIAN
// ══════════════════════════════════════════════════════════════

const guardianIdParams = studentPathParams.extend({ id: z.string().cuid() });

const guardianBody = z.object({
    relation: GuardianRelationSchema,
    name: z.string().min(2).max(100),
    nameBn: z.string().max(100).optional(),
    nid: z.string().max(20).optional(),
    phone: z
        .string()
        .regex(/^01[3-9]\d{8}$/, "Must be a valid BD mobile number"),
    occupation: z.string().max(100).optional(),
    monthlyIncome: z.number().int().nonnegative().optional(),
    education: z.string().max(100).optional(),
    isEmergency: z.boolean().optional().default(false),
});

export const listGuardiansSchema = z.object({
    params: studentPathParams,
});

export const createGuardianSchema = z.object({
    params: studentPathParams,
    body: guardianBody,
});

export const updateGuardianSchema = z.object({
    params: guardianIdParams,
    body: guardianBody
        .partial()
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field must be provided",
        }),
});

export const deleteGuardianSchema = z.object({
    params: guardianIdParams,
});

// ══════════════════════════════════════════════════════════════
// STUDENT ATTENDANCE
// ══════════════════════════════════════════════════════════════

export const listStudentAttendanceSchema = z.object({
    params: schoolIdParams,
    query: z.object({
        sectionId: z.string().cuid(),
        date: z.string().date().optional(),
        month: z
            .string()
            .optional()
            .transform((v) => (v ? parseInt(v, 10) : undefined))
            .pipe(z.number().int().min(1).max(12).optional()),
        year: z
            .string()
            .optional()
            .transform((v) => (v ? parseInt(v, 10) : undefined))
            .pipe(z.number().int().min(2000).max(2100).optional()),
    }),
});

export const bulkStudentAttendanceSchema = z.object({
    params: schoolIdParams,
    body: z.object({
        sectionId: z.string().cuid(),
        date: z.string().date(),
        records: z
            .array(
                z.object({
                    studentId: z.string().cuid(),
                    status: AttendanceStatusSchema,
                    note: z.string().max(200).optional(),
                }),
            )
            .min(1, "At least one attendance record is required"),
    }),
});

export const monthlyAttendanceReportSchema = z.object({
    params: schoolIdParams,
    query: z.object({
        sectionId: z.string().cuid(),
        month: z
            .string()
            .transform((v) => parseInt(v, 10))
            .pipe(z.number().int().min(1).max(12)),
        year: z
            .string()
            .transform((v) => parseInt(v, 10))
            .pipe(z.number().int().min(2000).max(2100)),
    }),
});

// ══════════════════════════════════════════════════════════════
// PROMOTION
// ══════════════════════════════════════════════════════════════

export const bulkPromotionSchema = z.object({
    params: schoolIdParams,
    body: z.object({
        academicYearId: z.string().cuid(),
        fromSectionId: z.string().cuid(),
        records: z
            .array(
                z.object({
                    studentId: z.string().cuid(),
                    status: PromotionStatusSchema,
                    toSectionId: z.string().cuid().optional(),
                    groupAssigned: SubjectGroupSchema.optional(),
                }),
            )
            .min(1, "At least one promotion record is required"),
    }),
});

export const updateGroupSchema = z.object({
    params: schoolIdParams.extend({ id: z.string().cuid() }),
    body: z.object({
        groupAssigned: SubjectGroupSchema,
        groupChangeLog: z.string().min(5).max(500),
    }),
});

// ══════════════════════════════════════════════════════════════
// TRANSFER CERTIFICATE
// ══════════════════════════════════════════════════════════════

export const getTransferCertSchema = z.object({
    params: studentPathParams,
});

export const createTransferCertSchema = z.object({
    params: studentPathParams,
    body: z.object({
        reason: z.string().max(500).optional(),
        lastClassStudied: z.string().max(100).optional(),
        lastExamResult: z.string().max(100).optional(),
        conductGrade: z.string().max(50).optional(),
        characterIssued: z.boolean().optional().default(true),
    }),
});

export const updateTransferStatusSchema = z.object({
    params: studentPathParams,
    body: z.object({
        status: TransferStatusSchema,
    }),
});
