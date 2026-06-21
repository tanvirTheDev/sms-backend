/** @format */

import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import type {
    SubscriptionListFilters,
    SubscriptionListResult,
    CreateSubscriptionInput,
    UpdateSubscriptionInput,
    CreateBillingRecordInput,
    PlatformDashboardStats,
    Subscription,
    BillingRecord,
} from "./types.ts";
// ─── Subscriptions ──────────────────────────────────────────────

async function listSubscriptions(
    filters: SubscriptionListFilters,
): Promise<SubscriptionListResult> {
    const { page, limit, status, plan } = filters;

    const where = {
        ...(status ? { status } : {}),
        ...(plan ? { plan } : {}),
    };

    const [data, total] = await Promise.all([
        prisma.subscription.findMany({
            where,
            skip: (page - 1) * limit,
            take: limit,
            orderBy: { createdAt: "desc" },
        }),
        prisma.subscription.count({ where }),
    ]);

    return {
        data,
        meta: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit) || 1,
        },
    };
}

async function createSubscription(
    input: CreateSubscriptionInput,
): Promise<Subscription> {
    const school = await prisma.school.findUnique({
        where: { id: input.schoolId },
        select: { id: true },
    });

    if (!school) {
        throw new AppError("SCHOOL_NOT_FOUND", 404);
    }

    const existing = await prisma.subscription.findUnique({
        where: { schoolId: input.schoolId },
        select: { id: true },
    });

    if (existing) {
        throw new AppError("SUBSCRIPTION_ALREADY_EXISTS", 409);
    }

    return prisma.subscription.create({
        data: {
            schoolId: input.schoolId,
            plan: input.plan,
            smsQuota: input.smsQuota,
            startDate: input.startDate,
            endDate: input.endDate,
            amount: input.amount,
            discountAmount: input.discountAmount,
            note: input.note,
        },
    });
}

async function getSubscriptionOrThrow(id: string): Promise<Subscription> {
    const subscription = await prisma.subscription.findUnique({
        where: { id },
    });

    if (!subscription) {
        throw new AppError("SUBSCRIPTION_NOT_FOUND", 404);
    }

    return subscription;
}

async function updateSubscription(
    id: string,
    input: UpdateSubscriptionInput,
): Promise<Subscription> {
    await getSubscriptionOrThrow(id);

    return prisma.subscription.update({
        where: { id },
        data: {
            ...(input.plan !== undefined ? { plan: input.plan } : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.smsQuota !== undefined
                ? { smsQuota: input.smsQuota }
                : {}),
            ...(input.startDate !== undefined
                ? { startDate: input.startDate }
                : {}),
            ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
            ...(input.amount !== undefined ? { amount: input.amount } : {}),
            ...(input.discountAmount !== undefined
                ? { discountAmount: input.discountAmount }
                : {}),
            ...(input.note !== undefined ? { note: input.note } : {}),
        },
    });
}

// ─── Billing ─────────────────────────────────────────────────────

async function getBillingHistory(
    subscriptionId: string,
): Promise<BillingRecord[]> {
    await getSubscriptionOrThrow(subscriptionId);

    return prisma.billingRecord.findMany({
        where: { subscriptionId },
        orderBy: { periodStart: "desc" },
    });
}

async function createBillingRecord(
    subscriptionId: string,
    input: CreateBillingRecordInput,
): Promise<BillingRecord> {
    await getSubscriptionOrThrow(subscriptionId);

    return prisma.billingRecord.create({
        data: {
            subscriptionId,
            amount: input.amount,
            plan: input.plan,
            paymentMethod: input.paymentMethod,
            transactionId: input.transactionId,
            bkashTrxId: input.bkashTrxId,
            receivedBy: input.receivedBy,
            paidAt: input.paidAt,
            periodStart: input.periodStart,
            periodEnd: input.periodEnd,
        },
    });
}

// ─── Platform Dashboard ─────────────────────────────────────────

async function getPlatformDashboard(): Promise<PlatformDashboardStats> {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const [
        totalSchools,
        activeSchools,
        totalStudents,
        totalStaff,
        revenueAgg,
        activeSubscriptions,
        trialSubscriptions,
        expiredSubscriptions,
    ] = await Promise.all([
        prisma.school.count(),
        prisma.school.count({ where: { isActive: true } }),
        prisma.student.count({ where: { isActive: true } }),
        prisma.staff.count({ where: { isActive: true } }),
        prisma.billingRecord.aggregate({
            _sum: { amount: true },
            where: {
                paidAt: { gte: monthStart, lt: monthEnd },
            },
        }),
        prisma.subscription.count({ where: { status: "ACTIVE" } }),
        prisma.subscription.count({ where: { plan: "TRIAL" } }),
        prisma.subscription.count({ where: { status: "EXPIRED" } }),
    ]);

    return {
        totalSchools,
        activeSchools,
        totalStudents,
        totalStaff,
        revenueThisMonth: Number(revenueAgg._sum.amount ?? 0),
        activeSubscriptions,
        trialSubscriptions,
        expiredSubscriptions,
    };
}

export const saasService = {
    listSubscriptions,
    createSubscription,
    updateSubscription,
    getBillingHistory,
    createBillingRecord,
    getPlatformDashboard,
};
