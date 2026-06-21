/** @format */

import { z } from "zod";

// ── Enums (mirrors schema.prisma) ─────────────────────────────
export const subscriptionPlanEnum = z.enum([
    "TRIAL",
    "BASIC",
    "STANDARD",
    "PREMIUM",
]);

export const subscriptionStatusEnum = z.enum([
    "ACTIVE",
    "EXPIRED",
    "SUSPENDED",
    "CANCELLED",
]);

export const paymentMethodEnum = z.enum([
    "CASH",
    "BKASH",
    "NAGAD",
    "ROCKET",
    "UPAY",
    "BANK",
    "CHEQUE",
    "MFS",
]);

// ── Params ─────────────────────────────────────────────────────
export const subscriptionIdParamSchema = z.object({
    id: z.string().min(1, "subscription id is required"),
});

// ── Query ──────────────────────────────────────────────────────
export const subscriptionListQuerySchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    status: subscriptionStatusEnum.optional(),
    plan: subscriptionPlanEnum.optional(),
});

// ── Body: Subscription ────────────────────────────────────────
// Base object kept refinement-free so `.partial()` works for PATCH.
// startDate/endDate/amount are optional here because for create,
// the service layer derives sane defaults from SystemSettings
// pricing (see saasService.createSubscription) when omitted.
const subscriptionBaseBody = z.object({
    schoolId: z.string().min(1, "schoolId is required"),
    plan: subscriptionPlanEnum,
    status: subscriptionStatusEnum.optional(),
    smsQuota: z.coerce.number().int().positive().optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    amount: z.coerce.number().min(0, "amount cannot be negative").optional(),
    discountAmount: z.coerce.number().min(0).optional(),
    note: z.string().max(1000).optional(),
});

export const createSubscriptionBodySchema = subscriptionBaseBody.refine(
    (data) => !data.startDate || !data.endDate || data.endDate > data.startDate,
    {
        error: "endDate must be after startDate",
        path: ["endDate"],
    },
);

// PATCH: schoolId not editable post-creation; everything else optional.
export const updateSubscriptionBodySchema = subscriptionBaseBody
    .omit({ schoolId: true })
    .partial()
    .refine(
        (data) =>
            !data.startDate || !data.endDate || data.endDate > data.startDate,
        {
            error: "endDate must be after startDate",
            path: ["endDate"],
        },
    );

// ── Body: BillingRecord ───────────────────────────────────────
const billingRecordBaseBody = z.object({
    amount: z.coerce.number().positive("amount must be greater than 0"),
    plan: subscriptionPlanEnum,
    paymentMethod: paymentMethodEnum.optional(),
    transactionId: z.string().max(255).optional(),
    bkashTrxId: z.string().max(255).optional(),
    receivedBy: z.string().max(255).optional(),
    paidAt: z.coerce.date().optional(),
    periodStart: z.coerce.date(),
    periodEnd: z.coerce.date(),
});

export const createBillingRecordBodySchema = billingRecordBaseBody.refine(
    (data) => data.periodEnd > data.periodStart,
    {
        error: "periodEnd must be after periodStart",
        path: ["periodEnd"],
    },
);

// ── Composite request schemas (params/query/body) ─────────────
export const listSubscriptionsSchema = z.object({
    query: subscriptionListQuerySchema,
});

export const createSubscriptionSchema = z.object({
    body: createSubscriptionBodySchema,
});

export const updateSubscriptionSchema = z.object({
    params: subscriptionIdParamSchema,
    body: updateSubscriptionBodySchema,
});

export const getBillingHistorySchema = z.object({
    params: subscriptionIdParamSchema,
});

export const createBillingRecordSchema = z.object({
    params: subscriptionIdParamSchema,
    body: createBillingRecordBodySchema,
});

export const getPlansSchema = z.object({});

export type CreateSubscriptionBody = z.infer<
    typeof createSubscriptionBodySchema
>;
export type UpdateSubscriptionBody = z.infer<
    typeof updateSubscriptionBodySchema
>;
export type CreateBillingRecordBody = z.infer<
    typeof createBillingRecordBodySchema
>;
export type SubscriptionListQuery = z.infer<typeof subscriptionListQuerySchema>;
