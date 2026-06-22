/** @format */

import { z } from "zod";
import { Subscription, BillingRecord } from "../../generated/prisma/client";
import {
    SubscriptionPlan,
    SubscriptionStatus,
    PaymentMethod,
} from "../../generated/prisma/enums";
import {
    listSubscriptionsSchema,
    createSubscriptionSchema,
    updateSubscriptionSchema,
    createBillingRecordSchema,
} from "./schema";

export type { Subscription, BillingRecord };

// ─── Request Bodies ────────────────────────────────────────────

export type ListSubscriptionsQuery = z.infer<
    typeof listSubscriptionsSchema
>["query"];

export type CreateSubscriptionBody = z.infer<
    typeof createSubscriptionSchema
>["body"];

export type UpdateSubscriptionBody = z.infer<
    typeof updateSubscriptionSchema
>["body"];

export type CreateBillingRecordBody = z.infer<
    typeof createBillingRecordSchema
>["body"];

// ─── Service-layer input shapes ────────────────────────────────
// (post-defaulting — plan/amount/dates may have been filled in by
// saasService.createSubscription before this point)

export interface CreateSubscriptionInput {
    schoolId: string;
    plan: SubscriptionPlan;
    smsQuota?: number;
    startDate?: Date;
    endDate?: Date;
    amount?: number;
    discountAmount?: number;
    note?: string;
}

export interface UpdateSubscriptionInput {
    plan?: SubscriptionPlan;
    status?: SubscriptionStatus;
    smsQuota?: number;
    startDate?: Date;
    endDate?: Date;
    amount?: number;
    discountAmount?: number;
    note?: string;
}

export interface CreateBillingRecordInput {
    amount: number;
    plan: SubscriptionPlan;
    paymentMethod?: PaymentMethod;
    transactionId?: string;
    bkashTrxId?: string;
    receivedBy?: string;
    paidAt?: Date;
    periodStart: Date;
    periodEnd: Date;
}

// ─── Plan Pricing (GET /saas/plans) ────────────────────────────

export interface PlanPricingEntry {
    price: number;
    sms: number;
}

export type PlanPricing = Record<
    "BASIC" | "STANDARD" | "PREMIUM",
    PlanPricingEntry
>;

// ─── Platform Dashboard ─────────────────────────────────────────

export interface PlatformDashboardStats {
    totalSchools: number;
    activeSchools: number;
    totalStudents: number;
    totalStaff: number;
    revenueThisMonth: number;
    activeSubscriptions: number;
    trialSubscriptions: number;
    expiredSubscriptions: number;
}

// ─── List result ────────────────────────────────────────────────

export interface SubscriptionListResult {
    data: Subscription[];
    meta: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}

// ─── Platform logo upload (POST /saas/settings/logo) ───────────

export interface PlatformLogoUploadResult {
    platformLogoUrl: string;
}
