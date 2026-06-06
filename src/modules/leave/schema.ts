/** @format */

import { z } from "zod";

// ─── Enums ──────────────────────────────────────────────────────

export const LeaveTypeEnum = z.enum([
    "SICK",
    "CASUAL",
    "EARNED",
    "MATERNITY",
    "PATERNITY",
    "HAJJ",
    "EXTRAORDINARY",
    "OTHER",
]);

export const LeaveStatusEnum = z.enum([
    "PENDING",
    "APPROVED",
    "REJECTED",
    "CANCELLED",
]);

// ─── Shared Params ──────────────────────────────────────────────

/**
 * schoolId + staffId are always present on every leave route.
 */
const staffParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
    staffId: z.string().cuid("Invalid staffId"),
});

const leaveIdParams = staffParams.extend({
    id: z.string().cuid("Invalid leave id"),
});

// ─── Bodies ─────────────────────────────────────────────────────

/**
 * Apply for leave.
 *
 * BD-specific notes:
 *  - `days` must be provided explicitly (rather than computed) because BD
 *    govt leave rules exclude weekends and govt holidays from day counts.
 *  - `year` is used for annual leave-balance tracking (e.g. casual leave
 *    quota per calendar year in BD govt service).
 *  - toDate must not be before fromDate.
 */
export const leaveApplicationBodySchema = z
    .object({
        type: LeaveTypeEnum,

        fromDate: z.coerce.date({
            message: "fromDate is required",
            error: "fromDate must be a valid date",
        }),

        toDate: z.coerce.date({
            message: "toDate is required",
            error: "toDate must be a valid date",
        }),

        days: z
            .number({ message: "days is required" })
            .int("days must be a whole number")
            .min(1, "days must be at least 1"),

        year: z.number().int().min(2000).max(2100).optional(),

        reason: z
            .string({ error: "reason is required" })
            .min(5, "Reason must be at least 5 characters")
            .max(1000, "Reason is too long"),
    })
    .refine((data) => data.toDate >= data.fromDate, {
        message: "toDate must be on or after fromDate",
        path: ["toDate"],
    });

export type LeaveApplicationBody = z.infer<typeof leaveApplicationBodySchema>;

/**
 * Review a leave application (PRINCIPAL / SCHOOL_ADMIN only).
 * Status can only be moved to APPROVED or REJECTED via review.
 * CANCELLED is a separate self-service action by the applicant.
 */
export const leaveReviewBodySchema = z.object({
    status: z.enum(["APPROVED", "REJECTED"], {
        required_error: "status is required",
        invalid_type_error: "status must be APPROVED or REJECTED",
    }),
    reviewNote: z.string().max(500, "Review note is too long").optional(),
});

export type LeaveReviewBody = z.infer<typeof leaveReviewBodySchema>;

/**
 * Staff member cancels their own pending application.
 */
export const leaveCancelBodySchema = z.object({
    reason: z.string().max(500, "Cancellation reason too long").optional(),
});

export type LeaveCancelBody = z.infer<typeof leaveCancelBodySchema>;

// ─── Query filters ──────────────────────────────────────────────

export const leaveListQuerySchema = z
    .object({
        status: LeaveStatusEnum.optional(),
        type: LeaveTypeEnum.optional(),
        year: z.coerce.number().int().min(2000).max(2100).optional(),
    })
    .optional();

// ─── Full Schemas ────────────────────────────────────────────────

export const listLeavesSchema = z.object({
    params: staffParams,
    query: leaveListQuerySchema,
});

export const getLeaveSchema = z.object({
    params: leaveIdParams,
});

export const createLeaveSchema = z.object({
    params: staffParams,
    body: leaveApplicationBodySchema,
});

export const reviewLeaveSchema = z.object({
    params: leaveIdParams,
    body: leaveReviewBodySchema,
});

export const cancelLeaveSchema = z.object({
    params: leaveIdParams,
    body: leaveCancelBodySchema,
});

export const deleteLeaveSchema = z.object({
    params: leaveIdParams,
});
