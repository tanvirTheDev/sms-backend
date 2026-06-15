/** @format */

import { z } from "zod";

// ─── Enum Schemas ────────────────────────────────────────────────

const BookStatusSchema = z.enum([
    "AVAILABLE",
    "ISSUED",
    "RESERVED",
    "LOST",
    "DAMAGED",
    "WITHDRAWN",
]);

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

const boolQuery = z
    .string()
    .optional()
    .transform((v) => {
        if (v === "true") return true;
        if (v === "false") return false;
        return undefined;
    })
    .pipe(z.boolean().optional());

const dateString = z
    .string()
    .date("Must be a valid date in YYYY-MM-DD format")
    .transform((v) => new Date(v));

// ══════════════════════════════════════════════════════════════
// LIBRARY BOOK SCHEMAS
// ══════════════════════════════════════════════════════════════

export const listLibraryBooksSchema = z.object({
    params: schoolIdParams,
    query: z
        .object({
            page: pageQuery,
            limit: limitQuery,
            search: z.string().optional(),
            category: z.string().optional(),
            status: BookStatusSchema.optional(),
        })
        .optional(),
});

export const getLibraryBookSchema = z.object({
    params: resourceParams,
});

// Raw shape — NO refinements attached, so .partial() is safe later
const libraryBookBodyShape = z.object({
    title: z.string().min(1, "Title is required").max(300).trim(),
    author: z.string().max(200).trim().optional(),
    isbn: z
        .string()
        .max(20, "ISBN must be at most 20 characters")
        .trim()
        .optional(),
    category: z.string().max(100).trim().optional(),
    totalCopies: z
        .number({ message: "totalCopies must be a number" })
        .int()
        .min(1, "totalCopies must be at least 1")
        .default(1),
    availableCopies: z
        .number({ message: "availableCopies must be a number" })
        .int()
        .min(0, "availableCopies cannot be negative")
        .default(1),
});

export const createLibraryBookSchema = z.object({
    params: schoolIdParams,
    body: libraryBookBodyShape.refine(
        (data) => data.availableCopies <= data.totalCopies,
        {
            message: "availableCopies cannot exceed totalCopies",
            path: ["availableCopies"],
        },
    ),
});

export const updateLibraryBookSchema = z.object({
    params: resourceParams,
    body: libraryBookBodyShape
        .extend({ status: BookStatusSchema.optional() })
        .partial()
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field must be provided",
        })
        .refine(
            (data) => {
                if (
                    data.availableCopies !== undefined &&
                    data.totalCopies !== undefined
                ) {
                    return data.availableCopies <= data.totalCopies;
                }
                return true;
            },
            {
                message: "availableCopies cannot exceed totalCopies",
                path: ["availableCopies"],
            },
        ),
});

export const deleteLibraryBookSchema = z.object({
    params: resourceParams,
});

// ══════════════════════════════════════════════════════════════
// LIBRARY ISSUE SCHEMAS
// ══════════════════════════════════════════════════════════════

export const listLibraryIssuesSchema = z.object({
    params: schoolIdParams,
    query: z
        .object({
            page: pageQuery,
            limit: limitQuery,
            studentId: z.string().cuid("Invalid studentId").optional(),
            bookId: z.string().cuid("Invalid bookId").optional(),
            isOverdue: boolQuery,
            finePaid: boolQuery,
            isReturned: boolQuery,
        })
        .optional(),
});

export const createLibraryIssueSchema = z.object({
    params: schoolIdParams,
    body: z.object({
        bookId: z.string().cuid("Invalid bookId"),
        studentId: z.string().cuid("Invalid studentId"),
        dueDate: dateString,
    }),
});

export const returnLibraryIssueSchema = z.object({
    params: resourceParams,
    body: z.object({
        fine: z
            .number({ message: "fine must be a number" })
            .nonnegative("fine cannot be negative")
            .max(99999.99, "fine is too large")
            .default(0),
        finePaid: z.boolean().optional().default(false),
    }),
});
