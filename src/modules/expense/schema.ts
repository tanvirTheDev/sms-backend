/** @format */

import { z } from "zod";

// ─── Enum Schemas ────────────────────────────────────────────────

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

// ─── Common Params ───────────────────────────────────────────────

const schoolIdParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
});

const resourceParams = schoolIdParams.extend({
    id: z.string().cuid("Invalid expense id"),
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

const dateString = z
    .string()
    .date("Must be a valid date in YYYY-MM-DD format")
    .transform((v) => new Date(v));

const optionalDateString = z
    .string()
    .date("Must be a valid date in YYYY-MM-DD format")
    .optional()
    .transform((v) => (v ? new Date(v) : undefined));

// ─── Expense Body ────────────────────────────────────────────────

const expenseBody = z.object({
    category: z
        .string()
        .min(2, "Category must be at least 2 characters")
        .max(100, "Category must be at most 100 characters")
        .trim(),
    description: z
        .string()
        .min(3, "Description must be at least 3 characters")
        .max(1000, "Description must be at most 1000 characters")
        .trim(),
    amount: z
        .number({ message: "Amount must be a number" })
        .positive("Amount must be greater than zero")
        .max(99_999_999.99, "Amount is too large"),
    date: dateString,
    paymentMethod: PaymentMethodSchema.optional(),
    attachment: z.string().url("Attachment must be a valid URL").optional(),
});

// ══════════════════════════════════════════════════════════════
// SCHEMAS
// ══════════════════════════════════════════════════════════════

export const listExpensesSchema = z.object({
    params: schoolIdParams,
    query: z
        .object({
            page: pageQuery,
            limit: limitQuery,
            month: monthQuery,
            year: yearQuery,
            category: z.string().optional(),
            paymentMethod: PaymentMethodSchema.optional(),
            fromDate: optionalDateString,
            toDate: optionalDateString,
        })
        .optional()
        .default({}),
});

export const getExpenseSchema = z.object({
    params: resourceParams,
});

export const createExpenseSchema = z.object({
    params: schoolIdParams,
    body: expenseBody,
});

export const updateExpenseSchema = z.object({
    params: resourceParams,
    body: expenseBody.partial().refine((data) => Object.keys(data).length > 0, {
        message: "At least one field must be provided",
    }),
});

export const deleteExpenseSchema = z.object({
    params: resourceParams,
});

export const expenseSummarySchema = z.object({
    params: schoolIdParams,
    query: z
        .object({
            month: monthQuery,
            year: yearQuery,
            fromDate: optionalDateString,
            toDate: optionalDateString,
        })
        .optional()
        .default({}),
});
