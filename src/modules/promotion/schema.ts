/** @format */

import { z } from "zod";

// ─── Enums ──────────────────────────────────────────────────────

export const PromotionStatusEnum = z.enum([
    "PROMOTED",
    "FAILED",
    "DROPPED",
    "TRANSFERRED",
    "DETAINED",
]);

export const SubjectGroupEnum = z.enum([
    "SCIENCE",
    "HUMANITIES",
    "COMMERCE",
    "GENERAL",
    "DAKHIL_SCIENCE",
    "DAKHIL_GENERAL",
    "ALIM_SCIENCE",
    "ALIM_GENERAL",
    "NONE",
]);

// ─── Shared Params ──────────────────────────────────────────────

const schoolParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
});

const promotionIdParams = schoolParams.extend({
    id: z.string().cuid("Invalid promotion record id"),
});

// ─── Per-student record inside bulk promotion ────────────────────

/**
 * Rules per record:
 *  - PROMOTED requires toSectionId (the destination section)
 *  - FAILED / DETAINED stays in the same section — toSectionId is optional
 *    (school may move them to a repeat section; if omitted, stays in place)
 *  - DROPPED / TRANSFERRED — toSectionId not required
 *  - groupAssigned is only meaningful when status === PROMOTED and the
 *    destination class is Grade 9 / 11 (where BD students pick Science /
 *    Humanities / Commerce). Defaults to NONE for other classes.
 */
const promotionRecordItemSchema = z
    .object({
        studentId: z.string().cuid("Invalid studentId"),

        status: PromotionStatusEnum,

        toSectionId: z.string().cuid("Invalid to Section Id").optional(),

        groupAssigned: SubjectGroupEnum.default("NONE"),
    })
    .superRefine((data, ctx) => {
        if (data.status === "PROMOTED" && !data.toSectionId) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["toSectionId"],
                message: "toSectionId is required when status is PROMOTED",
            });
        }
    });

export type PromotionRecordItem = z.infer<typeof promotionRecordItemSchema>;

// ─── Bulk Promotion Body ─────────────────────────────────────────

/**
 * Bulk promotion — processes an entire section at year-end.
 *
 * `fromSectionId`  the section being promoted out of
 * `academicYearId` the academic year that is ending
 * `records`        one entry per student in the section
 *
 * Validation:
 *  - records must not be empty
 *  - no duplicate studentIds within the same batch
 */
export const bulkPromotionBodySchema = z
    .object({
        academicYearId: z.string().cuid("Invalid academicYearId"),

        fromSectionId: z.string().cuid("Invalid fromSectionId ."),

        records: z
            .array(promotionRecordItemSchema)
            .min(1, "At least one student record is required")
            .max(200, "Cannot process more than 200 students in one batch"),
    })
    .superRefine((data, ctx) => {
        const ids = data.records.map((r) => r.studentId);
        const unique = new Set(ids);
        if (unique.size !== ids.length) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["records"],
                message: "Duplicate studentIds found in records",
            });
        }
    });

export type BulkPromotionBody = z.infer<typeof bulkPromotionBodySchema>;

// ─── Update Subject Group Body ───────────────────────────────────

/**
 * Admin override: change a student's subject group AFTER promotion.
 * This is a logged, audited action in BD schools (e.g. switching a
 * student from Science to Humanities after result review).
 * `groupChangeLog` is mandatory — must document why the change was made.
 */
export const updateGroupBodySchema = z.object({
    groupAssigned: SubjectGroupEnum,
    groupChangeLog: z
        .string({ message: "groupChangeLog is required" })
        .min(
            10,
            "groupChangeLog must be at least 10 characters — explain the reason",
        )
        .max(500, "groupChangeLog too long"),
});

export type UpdateGroupBody = z.infer<typeof updateGroupBodySchema>;

// ─── Query filters ───────────────────────────────────────────────

export const promotionListQuerySchema = z
    .object({
        academicYearId: z.string().cuid().optional(),
        fromSectionId: z.string().cuid().optional(),
        toSectionId: z.string().cuid().optional(),
        status: PromotionStatusEnum.optional(),
        studentId: z.string().cuid().optional(),
    })
    .optional();

// ─── Full Schemas ────────────────────────────────────────────────

export const listPromotionsSchema = z.object({
    params: schoolParams,
    query: promotionListQuerySchema,
});

export const getPromotionSchema = z.object({
    params: promotionIdParams,
});

export const bulkPromotionSchema = z.object({
    params: schoolParams,
    body: bulkPromotionBodySchema,
});

export const updateGroupSchema = z.object({
    params: promotionIdParams,
    body: updateGroupBodySchema,
});

export const deletePromotionSchema = z.object({
    params: promotionIdParams,
});
