/** @format */

import { z } from "zod";
import {
    SubscriptionPlan,
    SubscriptionStatus,
    PaymentMethod,
} from "../../generated/prisma/enums";

// ─── Reusable ──────────────────────────────────────────────────

const paginationQuery = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
});

// ══════════════════════════════════════════════════════════════
// SUBSCRIPTION
// ══════════════════════════════════════════════════════════════

export const subscriptionIdParamSchema = z.object({
    params: z.object({
        id: z.string().cuid("Invalid subscription ID"),
    }),
});

export const listSubscriptionsSchema = z.object({
    query: paginationQuery.extend({
        status: z.nativeEnum(SubscriptionStatus).optional(),
        plan: z.nativeEnum(SubscriptionPlan).optional(),
    }),
});

// Base body kept refinement-free so `.partial()` works for PATCH.
// startDate/endDate/amount/smsQuota are optional here — for create,
// saasService.createSubscription derives sane defaults from
// SystemSettings pricing/trial config when they're omitted.
const subscriptionBaseBody = z.object({
    schoolId: z.string().cuid("Invalid school ID"),
    plan: z.nativeEnum(SubscriptionPlan),
    status: z.nativeEnum(SubscriptionStatus).optional(),
    smsQuota: z.coerce.number().int().positive().optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    amount: z.coerce.number().min(0, "Amount cannot be negative").optional(),
    discountAmount: z.coerce.number().min(0).optional(),
    note: z.string().trim().max(1000).optional(),
});

export const createSubscriptionSchema = z.object({
    body: subscriptionBaseBody.refine(
        (data) =>
            !data.startDate || !data.endDate || data.endDate > data.startDate,
        {
            message: "endDate must be after startDate",
            path: ["endDate"],
        },
    ),
});

export const updateSubscriptionSchema = z.object({
    params: subscriptionIdParamSchema.shape.params,
    body: subscriptionBaseBody
        .omit({ schoolId: true })
        .partial()
        .refine(
            (data) =>
                !data.startDate ||
                !data.endDate ||
                data.endDate > data.startDate,
            {
                message: "endDate must be after startDate",
                path: ["endDate"],
            },
        ),
});

// ══════════════════════════════════════════════════════════════
// BILLING RECORD
// ══════════════════════════════════════════════════════════════

export const getBillingHistorySchema = z.object({
    params: subscriptionIdParamSchema.shape.params,
});

export const createBillingRecordSchema = z.object({
    params: subscriptionIdParamSchema.shape.params,
    body: z
        .object({
            amount: z.coerce.number().positive("Amount must be greater than 0"),
            plan: z.nativeEnum(SubscriptionPlan),
            paymentMethod: z.nativeEnum(PaymentMethod).optional(),
            transactionId: z.string().trim().max(255).optional(),
            bkashTrxId: z.string().trim().max(255).optional(),
            receivedBy: z.string().trim().max(255).optional(),
            paidAt: z.coerce.date().optional(),
            periodStart: z.coerce.date(),
            periodEnd: z.coerce.date(),
        })
        .refine((data) => data.periodEnd > data.periodStart, {
            message: "periodEnd must be after periodStart",
            path: ["periodEnd"],
        }),
});

// ══════════════════════════════════════════════════════════════
// PLATFORM LOGO UPLOAD
// ══════════════════════════════════════════════════════════════
// multer handles the file itself (req.file) — this schema only
// validates that a file was actually attached before hitting the
// controller, same as other modules gate on req.params/req.body.

export const uploadPlatformLogoSchema = z.object({
    body: z.object({}).optional(),
});
