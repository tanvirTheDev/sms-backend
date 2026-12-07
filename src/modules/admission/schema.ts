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
const AdmissionStatusSchema = z.enum(["APPLIED", "ADMITTED", "REJECTED"]);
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

// ─── Params ───────────────────────────────────────────────────

const schoolIdParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
});

const resourceParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
    id: z.string().cuid("Invalid admission id"),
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

const optionalDate = z
    .string()
    .date("Must be YYYY-MM-DD")
    .optional()
    .transform((v) => (v ? new Date(v) : undefined));

// multipart/form-data sends every field as a string, including numbers,
// and an empty input yields "" rather than omitting the key.
const optionalAmount = z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? undefined : v),
    z.coerce
        .number({ message: "Must be a number" })
        .nonnegative("Must be zero or greater")
        .max(99_999_999.99, "Amount is too large")
        .optional(),
);

// ─── Body shapes ──────────────────────────────────────────────
// photo is NOT accepted in the body — the controller sets it
// after Cloudinary upload.

const createAdmissionShape = z.object({
    name: z.string().min(2).max(100).trim(),
    nameBn: z.string().max(100).trim().optional(),
    birthRegNo: z.string().max(50).optional(),
    nid: z.string().max(20).optional(),
    gender: GenderSchema,
    religion: ReligionSchema.optional(),
    bloodGroup: BloodGroupSchema.optional(),
    dateOfBirth: optionalDate,
    address: z.string().max(500).optional(),
    previousSchool: z.string().max(200).optional(),
    desiredClassId: z.string().cuid("Invalid desiredClassId"),
    guardianName: z.string().min(2).max(100).trim(),
    guardianPhone: z
        .string({ message: "Guardian phone is required" })
        .regex(
            /^(?:\+880|880|0)?1[3-9]\d{8}$/,
            "Invalid Bangladeshi phone number",
        ),
    guardianRelation: GuardianRelationSchema.optional(),
    admissionFee: optionalAmount,
});

const updateAdmissionShape = createAdmissionShape.partial();

// ─── Exported schemas ─────────────────────────────────────────

export const listAdmissionsSchema = z.object({
    params: schoolIdParams,
    query: z.object({
        page: pageQuery,
        limit: limitQuery,
        search: z.string().optional(),
        status: AdmissionStatusSchema.optional(),
        desiredClassId: z.string().cuid().optional(),
    }),
});

export const getAdmissionSchema = z.object({
    params: resourceParams,
});

export const createAdmissionSchema = z.object({
    params: schoolIdParams,
    body: createAdmissionShape,
});

export const updateAdmissionSchema = z.object({
    params: resourceParams,
    body: updateAdmissionShape.refine((d) => Object.keys(d).length > 0, {
        message: "At least one field must be provided",
    }),
});

export const admitApplicationSchema = z.object({
    params: resourceParams,
    body: z.object({
        sectionId: z.string().cuid("Invalid sectionId"),
        password: z.string().min(6, "Password must be at least 6 characters"),
        feePaidAmount: z
            .number({ message: "Must be a number" })
            .nonnegative("Must be zero or greater")
            .max(99_999_999.99, "Amount is too large")
            .optional(),
        paymentMethod: PaymentMethodSchema.optional(),
        transactionId: z.string().max(100).optional(),
    }),
});

export const rejectApplicationSchema = z.object({
    params: resourceParams,
    body: z.object({
        rejectReason: z.string().min(3, "Reject reason is required").max(500),
    }),
});

export const cancelApplicationSchema = z.object({
    params: resourceParams,
});

// ─── Inferred types ───────────────────────────────────────────

export type CreateAdmissionBody = z.infer<typeof createAdmissionSchema>["body"];
export type UpdateAdmissionBody = z.infer<typeof updateAdmissionSchema>["body"];
export type AdmitApplicationBody = z.infer<typeof admitApplicationSchema>["body"];
export type RejectApplicationBody = z.infer<typeof rejectApplicationSchema>["body"];
export type ListAdmissionsQuery = z.infer<typeof listAdmissionsSchema>["query"];
