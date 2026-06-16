/** @format */

import { z } from "zod";
import { PaymentStatus } from "../../generated/prisma/enums";

// ─── Enum Schemas ────────────────────────────────────────────────

const FeeTypeSchema = z.enum([
    "TUITION",
    "SESSION",
    "ADMISSION",
    "EXAM",
    "BOARD_FORM",
    "BOARD_CENTER",
    "SPORTS",
    "LIBRARY",
    "TRANSPORT",
    "DEVELOPMENT",
    "CAUTION_MONEY",
    "FINE",
    "OTHER",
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

const PaymentStatusSchema = z.enum(["PAID", "UNPAID", "PARTIAL", "WAIVED"]);

// ─── Common Params ───────────────────────────────────────────────

const schoolIdParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
});

const resourceParams = schoolIdParams.extend({
    id: z.string().cuid("Invalid id"),
});

// ─── Query Coercers ──────────────────────────────────────────────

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

const boolQuery = z
    .string()
    .optional()
    .transform((v) => {
        if (v === "true") return true;
        if (v === "false") return false;
        return undefined;
    })
    .pipe(z.boolean().optional());

// ─── Reusable amount field ────────────────────────────────────────

const amountField = z
    .number({ message: "Must be a number" })
    .nonnegative("Must be zero or greater")
    .max(99_999_999.99, "Amount is too large");

// ══════════════════════════════════════════════════════════════
// FEE STRUCTURE SCHEMAS
// ══════════════════════════════════════════════════════════════

export const listFeeStructuresSchema = z.object({
    params: schoolIdParams,
    query: z
        .object({
            academicYearId: z.string().cuid().optional(),
            classId: z.string().cuid().optional(),
            feeType: FeeTypeSchema.optional(),
        })
        .optional()
        .default({}),
});

export const getFeeStructureSchema = z.object({
    params: resourceParams,
});

const feeStructureBody = z.object({
    academicYearId: z.string().cuid("Invalid academicYearId"),
    classId: z.string().cuid("Invalid classId"),
    feeType: FeeTypeSchema,
    name: z.string().min(2).max(100).trim(),
    amount: amountField.positive("Amount must be greater than zero"),
    dueDay: z
        .number()
        .int()
        .min(1, "dueDay must be between 1 and 31")
        .max(31, "dueDay must be between 1 and 31")
        .optional(),
    isRecurring: z.boolean().optional().default(true),
});

export const createFeeStructureSchema = z.object({
    params: schoolIdParams,
    body: feeStructureBody,
});

export const updateFeeStructureSchema = z.object({
    params: resourceParams,
    body: feeStructureBody
        .omit({ academicYearId: true, classId: true })
        .partial()
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field must be provided",
        }),
});

export const deleteFeeStructureSchema = z.object({
    params: resourceParams,
});

// ══════════════════════════════════════════════════════════════
// FEE COLLECTION SCHEMAS
// ══════════════════════════════════════════════════════════════

export const listFeeCollectionsSchema = z.object({
    params: schoolIdParams,
    query: z
        .object({
            page: pageQuery,
            limit: limitQuery,
            studentId: z.string().cuid().optional(),
            status: PaymentStatusSchema.optional(),
            feeType: FeeTypeSchema.optional(),
            billingMonth: monthQuery,
            billingYear: yearQuery,
            academicYearId: z.string().cuid().optional(),
        })
        .optional(),
});

export const getFeeCollectionSchema = z.object({
    params: resourceParams,
});

const feeCollectionBody = z
    .object({
        studentId: z.string().cuid("Invalid studentId"),
        academicYearId: z.string().cuid("Invalid academicYearId"),
        feeStructureId: z.string().cuid("Invalid feeStructureId").optional(),
        feeType: FeeTypeSchema,
        billingMonth: z.number().int().min(1).max(12).optional(),
        billingYear: z
            .number({ message: "billingYear is required" })
            .int()
            .min(2000)
            .max(2100),
        amount: amountField.positive("Amount must be greater than zero"),
        discount: amountField.optional().default(0),
        waiverReason: z.string().max(500).optional(),
        paidAmount: amountField.optional().default(0),
        status: PaymentStatusSchema.optional().default("UNPAID"),
        paymentMethod: PaymentMethodSchema.optional(),
        transactionId: z.string().max(100).optional(),
    })
    .refine(
        (data) => {
            // billingMonth is required for recurring fee types
            const recurringTypes = ["TUITION"] as const;
            if (
                recurringTypes.includes(data.feeType as any) &&
                !data.billingMonth
            ) {
                return false;
            }
            return true;
        },
        {
            message: "billingMonth is required for TUITION fee type",
            path: ["billingMonth"],
        },
    )
    .refine((data) => data.paidAmount <= data.amount, {
        message: "paidAmount cannot exceed amount",
        path: ["paidAmount"],
    })
    .refine((data) => data.discount <= data.amount, {
        message: "discount cannot exceed amount",
        path: ["discount"],
    });

export const createFeeCollectionSchema = z.object({
    params: schoolIdParams,
    body: feeCollectionBody,
});

const updateFeeCollectionBody = z
    .object({
        discount: amountField.optional(),
        waiverReason: z.string().max(500).optional(),
        paidAmount: amountField.optional(),
        status: PaymentStatusSchema.optional(),
        paymentMethod: PaymentMethodSchema.optional(),
        transactionId: z.string().max(100).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
        message: "At least one field must be provided",
    });

export const updateFeeCollectionSchema = z.object({
    params: resourceParams,
    body: updateFeeCollectionBody,
});

// ══════════════════════════════════════════════════════════════
// DUE REPORT SCHEMA
// ══════════════════════════════════════════════════════════════

export const dueReportSchema = z.object({
    params: schoolIdParams,
    query: z
        .object({
            academicYearId: z.string().cuid().optional(),
            classId: z.string().cuid().optional(),
            sectionId: z.string().cuid().optional(),
        })
        .optional()
        .default({}),
});

// ══════════════════════════════════════════════════════════════
// FEE SUMMARY SCHEMA
// ══════════════════════════════════════════════════════════════

export const feeSummarySchema = z.object({
    params: schoolIdParams,
    query: z
        .object({
            academicYearId: z.string().cuid().optional(),
            billingMonth: monthQuery,
            billingYear: yearQuery,
        })
        .optional()
        .default({}),
});

const schoolParamsSchema = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
});

// MY FEES (student/parent self-service)
// GET /schools/:schoolId/fee-collections/my-fees
export const getMyFeesSchema = z.object({
    params: schoolParamsSchema,
    query: z.object({
        studentId: z.string().cuid("Invalid studentId"),
        academicYearId: z.string().cuid("Invalid academicYearId").optional(),
        status: z.nativeEnum(PaymentStatus).optional(),
        billingYear: z.coerce.number().int().min(2000).optional(),
    }),
    body: z.object({}).optional(),
});

export type GetMyFeesInput = z.infer<typeof getMyFeesSchema>;
