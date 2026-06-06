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
const AttendanceStatusSchema = z.enum(["PRESENT", "ABSENT", "LATE", "LEAVE"]);
const LeaveTypeSchema = z.enum([
    "SICK",
    "CASUAL",
    "EARNED",
    "MATERNITY",
    "PATERNITY",
    "HAJJ",
    "EXTRAORDINARY",
    "OTHER",
]);
const LeaveStatusSchema = z.enum([
    "PENDING",
    "APPROVED",
    "REJECTED",
    "CANCELLED",
]);
const PaymentMethodSchema = z.enum([
    "CASH",
    "BKASH",
    "NAGAD",
    "ROCKET",
    "UPAY",
    "BANK",
    "CHEQUE",
    "MFS",
]);
const ServiceBookEntryTypeSchema = z.enum([
    "JOINING",
    "TRANSFER",
    "PROMOTION",
    "INCREMENT",
    "MPO_ENLISTMENT",
    "MPO_CESSATION",
    "TRAINING",
    "DISCIPLINARY",
    "SUSPENSION",
    "RETIREMENT",
    "OTHER",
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

const monthQuery = z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : undefined))
    .pipe(z.number().int().min(1).max(12).optional());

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
        .optional()
        .default({}),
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

// ══════════════════════════════════════════════════════════════
// SERVICE BOOK
// ══════════════════════════════════════════════════════════════

export const listServiceBookSchema = z.object({
    params: staffPathParams,
});

const serviceBookBody = z.object({
    type: ServiceBookEntryTypeSchema,
    date: dateString,
    description: z.string().min(3).max(1000),
    orderRef: z.string().max(100).optional(),
    attachment: z.string().url().optional(),
});

export const createServiceBookEntrySchema = z.object({
    params: staffPathParams,
    body: serviceBookBody,
});

export const updateServiceBookEntrySchema = z.object({
    params: staffEntryParams,
    body: serviceBookBody
        .partial()
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field must be provided",
        }),
});

export const deleteServiceBookEntrySchema = z.object({
    params: staffEntryParams,
});

// ══════════════════════════════════════════════════════════════
// STAFF ATTENDANCE
// ══════════════════════════════════════════════════════════════

export const listStaffAttendanceSchema = z.object({
    params: schoolIdParams,
    query: z.object({
        date: z.string().date().optional(),
        month: monthQuery,
        year: yearQuery,
        staffId: z.string().cuid().optional(),
    }),
});

export const bulkStaffAttendanceSchema = z.object({
    params: schoolIdParams,
    body: z.object({
        date: z.string().date("Must be a valid date in YYYY-MM-DD format"),
        records: z
            .array(
                z.object({
                    staffId: z.string().cuid(),
                    status: AttendanceStatusSchema,
                    note: z.string().max(200).optional(),
                }),
            )
            .min(1, "At least one attendance record is required"),
    }),
});

// ══════════════════════════════════════════════════════════════
// LEAVE
// ══════════════════════════════════════════════════════════════

export const listLeaveSchema = z.object({
    params: staffPathParams,
    query: z
        .object({
            status: LeaveStatusSchema.optional(),
            year: yearQuery,
        })
        .optional()
        .default({}),
});

export const createLeaveSchema = z.object({
    params: staffPathParams,
    body: z
        .object({
            type: LeaveTypeSchema,
            fromDate: z
                .string()
                .date("Must be a valid date in YYYY-MM-DD format"),
            toDate: z
                .string()
                .date("Must be a valid date in YYYY-MM-DD format"),
            days: z.number().int().min(1).max(365),
            year: z.number().int().min(2000).max(2100).optional(),
            reason: z.string().min(5).max(1000),
        })
        .refine((data) => new Date(data.fromDate) <= new Date(data.toDate), {
            message: "fromDate must be on or before toDate",
            path: ["fromDate"],
        }),
});

export const reviewLeaveSchema = z.object({
    params: staffEntryParams,
    body: z.object({
        status: z.enum(["APPROVED", "REJECTED"]),
        reviewNote: z.string().max(500).optional(),
    }),
});

// ══════════════════════════════════════════════════════════════
// SALARY
// ══════════════════════════════════════════════════════════════

export const listSalarySchema = z.object({
    params: schoolIdParams,
    query: z
        .object({
            staffId: z.string().cuid().optional(),
            month: monthQuery,
            year: yearQuery,
            isPaid: boolQuery,
        })
        .optional()
        .default({}),
});

const salaryBody = z.object({
    staffId: z.string().cuid(),
    academicYearId: z.string().cuid(),
    month: z.number().int().min(1).max(12),
    year: z.number().int().min(2000).max(2100),
    isMPOEligible: z.boolean().optional().default(false),
    mpoAmount: z.number().nonnegative().optional().default(0),
    schoolAmount: z.number().nonnegative().optional().default(0),
    bonus: z.number().nonnegative().optional().default(0),
    deduction: z.number().nonnegative().optional().default(0),
    netAmount: z.number().nonnegative(),
    isPaid: z.boolean().optional().default(false),
    paymentMethod: PaymentMethodSchema.optional(),
    note: z.string().max(500).optional(),
});

export const createSalaryRecordSchema = z.object({
    params: schoolIdParams,
    body: salaryBody,
});

export const updateSalaryRecordSchema = z.object({
    params: staffIdParams,
    body: salaryBody
        .omit({ staffId: true, academicYearId: true, month: true, year: true })
        .partial()
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field must be provided",
        }),
});

export const getSalarySlipSchema = z.object({
    params: staffIdParams,
});
