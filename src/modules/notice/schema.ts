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
    query: z
        .object({
            page: pageQuery,
            limit: limitQuery,
            target: NoticeTargetSchema.optional(),
            isPublished: boolQuery,
            wingTarget: WingSchema.optional(),
            classId: z.string().cuid().optional(),
            sectionId: z.string().cuid().optional(),
            search: z.string().optional(),
        })
        .optional()
        .default({}),
});

export const getNoticeSchema = z.object({
    params: resourceParams,
});

const noticeBody = z
    .object({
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
        target: NoticeTargetSchema.optional().default("ALL"),
        wingTarget: WingSchema.optional(),
        classId: z.string().cuid("Invalid classId").optional(),
        sectionId: z.string().cuid("Invalid sectionId").optional(),
        isPublished: z.boolean().optional().default(false),
    })
    // Target-scoping rules
    .refine(
        (data) => {
            if (data.target === "WING" && !data.wingTarget) return false;
            return true;
        },
        {
            message: "wingTarget is required when target is WING",
            path: ["wingTarget"],
        },
    )
    .refine(
        (data) => {
            if (data.target === "CLASS" && !data.classId) return false;
            return true;
        },
        {
            message: "classId is required when target is CLASS",
            path: ["classId"],
        },
    )
    .refine(
        (data) => {
            if (data.target === "SECTION" && !data.sectionId) return false;
            return true;
        },
        {
            message: "sectionId is required when target is SECTION",
            path: ["sectionId"],
        },
    )
    // Prevent stray IDs for non-matching targets
    .refine(
        (data) => {
            if (data.wingTarget && data.target !== "WING") return false;
            return true;
        },
        {
            message: "wingTarget should only be set when target is WING",
            path: ["wingTarget"],
        },
    )
    .refine(
        (data) => {
            if (
                data.classId &&
                !["CLASS", "SECTION"].includes(data.target ?? "ALL")
            )
                return false;
            return true;
        },
        {
            message:
                "classId should only be set when target is CLASS or SECTION",
            path: ["classId"],
        },
    )
    .refine(
        (data) => {
            if (data.sectionId && data.target !== "SECTION") return false;
            return true;
        },
        {
            message: "sectionId should only be set when target is SECTION",
            path: ["sectionId"],
        },
    );

export const createNoticeSchema = z.object({
    params: schoolIdParams,
    body: noticeBody,
});

export const updateNoticeSchema = z.object({
    params: resourceParams,
    body: noticeBody.partial().refine((data) => Object.keys(data).length > 0, {
        message: "At least one field must be provided",
    }),
});

export const deleteNoticeSchema = z.object({
    params: resourceParams,
});

export const publishNoticeSchema = z.object({
    params: resourceParams,
    body: z.object({
        isPublished: z.boolean({
            message: "isPublished is required",
            error: "isPublished must be a boolean",
        }),
    }),
});
