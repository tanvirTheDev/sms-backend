/** @format */

import { z } from "zod";

// ─── Reusable Enum Schemas ───────────────────────────────────────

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
const StaffRoleSchema = z.enum([
    "PRINCIPAL",
    "HEADMASTER",
    "VICE_PRINCIPAL",
    "ASSISTANT_HEADMASTER",
    "SENIOR_TEACHER",
    "TEACHER",
    "ASSISTANT_TEACHER",
    "LECTURER",
    "DEMONSTRATOR",
    "LIBRARIAN",
    "LAB_ASSISTANT",
    "COMPUTER_OPERATOR",
    "ACCOUNTANT",
    "OFFICE_ASSISTANT",
    "PEON",
    "GUARD",
]);
const ManagementTypeSchema = z.enum([
    "GOVERNMENT",
    "SEMI_GOVERNMENT",
    "MPO",
    "NON_MPO",
    "PRIVATE",
    "AUTONOMOUS",
]);



// ─── Reusable BD Phone Validator ─────────────────────────────────

const bdPhone = z
    .string()
    .regex(
        /^01[3-9]\d{8}$/,
        "Must be a valid BD mobile number (e.g. 01711000000)",
    );

// ─── Common Path Params ──────────────────────────────────────────

const schoolIdParams = z.object({ schoolId: z.string().cuid() });
const staffIdParams = schoolIdParams.extend({ id: z.string().cuid() });
const staffPathParams = schoolIdParams.extend({ staffId: z.string().cuid() });
const staffEntryParams = staffPathParams.extend({ id: z.string().cuid() });

// ─── Date coercion helper ────────────────────────────────────────

const dateString = z
    .string()
    .date("Must be a valid date in YYYY-MM-DD format")
    .transform((v) => new Date(v));

const optionalDateString = z
    .string()
    .date("Must be a valid date in YYYY-MM-DD format")
    .optional()
    .transform((v) => (v ? new Date(v) : undefined));

// ─── Query string number helpers ─────────────────────────────────

const pageQuery = z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : 1))
    .pipe(z.number().int().min(1));

const limitQuery = z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : 20))
    .pipe(z.number().int().min(1).max(100));

const boolQuery = z
    .string()
    .optional()
    .transform((v) => {
        if (v === "true") return true;
        if (v === "false") return false;
        return undefined;
    })
    .pipe(z.boolean().optional());

const yearQuery = z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : undefined))
    .pipe(z.number().int().min(2000).max(2100).optional());

// ══════════════════════════════════════════════════════════════
// STAFF
// ══════════════════════════════════════════════════════════════

export const listStaffSchema = z.object({
    params: schoolIdParams,
    query: z
        .object({
            page: pageQuery,
            limit: limitQuery,
            search: z.string().optional(),
            role: StaffRoleSchema.optional(),
            isActive: boolQuery,
        })
        .optional(),
});

export const getStaffSchema = z.object({
    params: staffIdParams,
});

const staffBody = z.object({
    name: z.string().min(2).max(100),
    nameBn: z.string().max(100).optional(),
    nid: z
        .string()
        .regex(/^\d{10}(\d{7})?$/, "NID must be 10 or 17 digits")
        .optional(),
    phone: bdPhone,
    email: z.string().email().optional(),
    password: z.string().min(6).max(100),
    gender: GenderSchema,
    religion: ReligionSchema.optional(),
    bloodGroup: BloodGroupSchema.optional(),
    dateOfBirth: optionalDateString,
    photo: z.string().url().optional(),
    address: z.string().max(500).optional(),
    designation: z.string().min(2).max(100),
    role: StaffRoleSchema,
    mpoStatus: ManagementTypeSchema.optional().default("NON_MPO"),
    mpoIndex: z.string().max(50).optional(),
    joiningDate: dateString,
    employeeId: z.string().max(50).optional(),
    indexNo: z.string().max(50).optional(),
    tin: z
        .string()
        .regex(/^\d{12}$/, "TIN must be exactly 12 digits")
        .optional(),
    subjectSpec: z.string().max(200).optional(),
});

export const createStaffSchema = z.object({
    params: schoolIdParams,
    body: staffBody,
});

export const updateStaffSchema = z.object({
    params: staffIdParams,
    body: staffBody
        .omit({ password: true })
        .partial()
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field must be provided",
        }),
});

export const deactivateStaffSchema = z.object({
    params: staffIdParams,
});
