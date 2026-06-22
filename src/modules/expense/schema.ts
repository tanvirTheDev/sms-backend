/** @format */

import { z } from "zod";

import { PaymentMethod } from "../../generated/prisma/enums";

// ─── Enums ────────────────────────────────────────────────────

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
    id: z.string().cuid("Invalid expense id"),
});

// ─── Query coercers ───────────────────────────────────────────
// Note: query strings always arrive as strings from Express.
// .default() before .transform() ensures undefined is resolved first.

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
    .date("Must be YYYY-MM-DD")
    .transform((v) => new Date(v));

const optionalDateString = z
    .string()
    .date("Must be YYYY-MM-DD")
    .optional()
    .transform((v) => (v ? new Date(v) : undefined));

// ─── Body ─────────────────────────────────────────────────────
// attachment is NOT in the body — it comes from the uploaded file.
// If someone sends it in JSON we ignore it; the controller sets it
// after Cloudinary upload.

const expenseBodyShape = z.object({
    category: z
        .string()
        .min(2, "Category must be at least 2 characters")
        .max(100)
        .trim(),
    description: z
        .string()
        .min(3, "Description must be at least 3 characters")
        .max(1000)
        .trim(),
    amount: z
        .number({ message: "Amount must be a number" })
        .positive("Amount must be positive")
        .max(99_999_999.99, "Amount too large"),
    date: dateString,
    paymentMethod: PaymentMethodSchema.optional(),
});

// ─── Schemas ──────────────────────────────────────────────────

export const listExpensesSchema = z.object({
    params: schoolIdParams,
    query: z.object({
        page: pageQuery,
        limit: limitQuery,
        month: monthQuery,
        year: yearQuery,
        category: z.string().optional(),
        paymentMethod: PaymentMethodSchema.optional(),
        fromDate: optionalDateString,
        toDate: optionalDateString,
    }),
});

export const getExpenseSchema = z.object({
    params: resourceParams,
});

export const createExpenseSchema = z.object({
    params: schoolIdParams,
    body: expenseBodyShape,
});

export const updateExpenseSchema = z.object({
    params: resourceParams,
    body: expenseBodyShape.partial().refine((d) => Object.keys(d).length > 0, {
        message: "At least one field must be provided",
    }),
});

export const deleteExpenseSchema = z.object({
    params: resourceParams,
});

export const expenseSummarySchema = z.object({
    params: schoolIdParams,
    query: z.object({
        month: monthQuery,
        year: yearQuery,
        fromDate: optionalDateString,
        toDate: optionalDateString,
    }),
});

// ─── Inferred types ───────────────────────────────────────────

export type CreateExpenseBody = z.infer<typeof createExpenseSchema>["body"];
export type UpdateExpenseBody = z.infer<typeof updateExpenseSchema>["body"];
export type ListExpensesQuery = z.infer<typeof listExpensesSchema>["query"];
export type ExpenseSummaryQuery = z.infer<typeof expenseSummarySchema>["query"];
