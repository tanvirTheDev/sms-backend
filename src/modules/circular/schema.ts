/** @format */

import { z } from "zod";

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

// ══════════════════════════════════════════════════════════════
// CIRCULAR SCHEMAS
// ══════════════════════════════════════════════════════════════

export const listCircularsSchema = z.object({
    params: schoolIdParams,
    query: z.object({
        page: pageQuery,
        limit: limitQuery,
        isPublished: boolQuery,
        search: z.string().optional(),
    }),
});

export const getCircularSchema = z.object({
    params: resourceParams,
});

const circularBodySchema = z.object({
    circularNo: z
        .string()
        .max(100, "circularNo must be at most 100 characters")
        .trim()
        .optional(),
    title: z
        .string()
        .min(3, "Title must be at least 3 characters")
        .max(200)
        .trim(),
    body: z
        .string()
        .min(5, "Body must be at least 5 characters")
        .max(10000)
        .trim(),
    fileUrl: z.string().url("fileUrl must be a valid URL").optional(),
    isPublished: z.boolean().optional().default(false),
});

export const createCircularSchema = z.object({
    params: schoolIdParams,
    body: circularBodySchema,
});

export const updateCircularSchema = z.object({
    params: resourceParams,
    body: circularBodySchema
        .partial()
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field must be provided",
        }),
});

export const deleteCircularSchema = z.object({
    params: resourceParams,
});

export const publishCircularSchema = z.object({
    params: resourceParams,
    body: z.object({
        isPublished: z.boolean({ message: "isPublished must be a boolean" }),
    }),
});

// ─── Types ───────────────────────────────────────────────────────

export type CreateCircularBody = z.infer<typeof createCircularSchema>["body"];
export type UpdateCircularBody = z.infer<typeof updateCircularSchema>["body"];
