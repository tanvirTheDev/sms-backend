/** @format */

import { z } from "zod";

// ─── Enum Schemas ────────────────────────────────────────────────

const NoticeTargetSchema = z.enum([
    "ALL",
    "WING",
    "CLASS",
    "SECTION",
    "STAFF",
    "PARENTS",
]);

const WingSchema = z.enum([
    "PRE_PRIMARY",
    "PRIMARY",
    "SECONDARY",
    "HIGHER_SECONDARY",
    "MADRASA",
    "VOCATIONAL",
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

// ══════════════════════════════════════════════════════════════
// NOTICE SCHEMAS
// ══════════════════════════════════════════════════════════════

export const listNoticesSchema = z.object({
    params: schoolIdParams,
    query: z.object({
        page: pageQuery,
        limit: limitQuery,
        target: NoticeTargetSchema.optional(),
        isPublished: boolQuery,
        wingTarget: WingSchema.optional(),
        classId: z.string().cuid().optional(),
        sectionId: z.string().cuid().optional(),
        search: z.string().optional(),
    }),
});

export const getNoticeSchema = z.object({
    params: resourceParams,
});

// ─── Notice Body ─────────────────────────────────────────────────
// Kept as plain z.object — no refinements — so .partial() works on update

const noticeBodySchema = z.object({
    title: z
        .string()
        .trim()
        .min(3, "Title must be at least 3 characters")
        .max(200),
    body: z
        .string()
        .trim()
        .min(5, "Body must be at least 5 characters")
        .max(10000),
    target: NoticeTargetSchema.optional().default("ALL"),
    wingTarget: WingSchema.optional(),
    classId: z.string().cuid("Invalid classId").optional(),
    sectionId: z.string().cuid("Invalid sectionId").optional(),
    isPublished: z.boolean().optional().default(false),
});

// Target scoping validated in service layer — keeps schema simple
// Service checks: WING→wingTarget, CLASS→classId, SECTION→sectionId

export const createNoticeSchema = z.object({
    params: schoolIdParams,
    body: noticeBodySchema,
});

export const updateNoticeSchema = z.object({
    params: resourceParams,
    body: noticeBodySchema
        .partial()
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field must be provided",
        }),
});

export const deleteNoticeSchema = z.object({
    params: resourceParams,
});

export const publishNoticeSchema = z.object({
    params: resourceParams,
    body: z.object({
        isPublished: z.boolean({ message: "isPublished must be a boolean" }),
    }),
});

// ─── Types ───────────────────────────────────────────────────────

export type CreateNoticeBody = z.infer<typeof createNoticeSchema>["body"];
export type UpdateNoticeBody = z.infer<typeof updateNoticeSchema>["body"];
