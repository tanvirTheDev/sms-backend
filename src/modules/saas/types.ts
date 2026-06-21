/** @format */

import type {
    Subscription,
    BillingRecord,
} from "../../generated/prisma/client.js";
import type {
    SubscriptionPlan,
    SubscriptionStatus,
    PaymentMethod,
} from "../../generated/prisma/enums.js";

export type { Subscription, BillingRecord };

export interface SubscriptionListFilters {
    status?: SubscriptionStatus;
    plan?: SubscriptionPlan;
    page: number;
    limit: number;
}

export interface SubscriptionListResult {
    data: Subscription[];
    meta: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}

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

// One entry per paid plan tier — TRIAL is intentionally excluded since it
// has no price and is provisioned via trialDays/trialSmsQuota instead.
export interface PlanPricingEntry {
    price: number;
    sms: number;
}

export type PlanPricing = Record<
    "BASIC" | "STANDARD" | "PREMIUM",
    PlanPricingEntry
>;

export interface TrialPricing {
    trialDays: number;
    trialSmsQuota: number;
}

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
