/** @format */

import { prisma } from "../../lib/prisma";
import uploadToCloudinary from "../../utils/uploadToCloudinary";
import {
    CreateSubscriptionInput,
    UpdateSubscriptionInput,
    CreateBillingRecordInput,
    ListSubscriptionsQuery,
    SubscriptionListResult,
    PlatformDashboardStats,
    PlanPricing,
    PlatformLogoUploadResult,
} from "./types";

const SYSTEM_SETTINGS_ID = "SYSTEM";
const DEFAULT_BILLING_CYCLE_DAYS = 30;

function addDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
}

// SystemSettings is a platform-wide singleton (id is always "SYSTEM").
// All its fields have @default values in the schema, so if the row
// hasn't been seeded yet we create it on first read.
async function getSystemSettings() {
    const existing = await prisma.systemSettings.findUnique({
        where: { id: SYSTEM_SETTINGS_ID },
    });

    if (existing) return existing;

    return prisma.systemSettings.create({
        data: { id: SYSTEM_SETTINGS_ID },
    });
}

function planPricingFromSettings(
    settings: Awaited<ReturnType<typeof getSystemSettings>>,
): PlanPricing {
    return {
        BASIC: {
            price: Number(settings.basicPlanMonthlyPrice),
            sms: settings.basicPlanSmsQuota,
        },
        STANDARD: {
            price: Number(settings.standardPlanMonthlyPrice),
            sms: settings.standardPlanSmsQuota,
        },
        PREMIUM: {
            price: Number(settings.premiumPlanMonthlyPrice),
            sms: settings.premiumPlanSmsQuota,
        },
    };
}

export const saasService = {
    // ─── Plan Pricing ───────────────────────────────────────────

    async getPlanPricing(): Promise<PlanPricing> {
        const settings = await getSystemSettings();
        return planPricingFromSettings(settings);
    },

    // ─── Subscriptions ──────────────────────────────────────────

    async listSubscriptions(
        query: ListSubscriptionsQuery,
    ): Promise<SubscriptionListResult> {
        const page = query.page ?? 1;
        const limit = query.limit ?? 20;
        const skip = (page - 1) * limit;

        const where: any = {};
        if (query.status) where.status = query.status;
        if (query.plan) where.plan = query.plan;

        const [data, total] = await Promise.all([
            prisma.subscription.findMany({
                where,
                skip,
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
    },

    async createSubscription(input: CreateSubscriptionInput) {
        const school = await prisma.school.findUnique({
            where: { id: input.schoolId },
            select: { id: true },
        });
        if (!school) throw new Error("SCHOOL_NOT_FOUND");

        const existing = await prisma.subscription.findUnique({
            where: { schoolId: input.schoolId },
            select: { id: true },
        });
        if (existing) throw new Error("SUBSCRIPTION_ALREADY_EXISTS");

        const settings = await getSystemSettings();
        const today = new Date();

        let amount = input.amount;
        let smsQuota = input.smsQuota;
        let startDate = input.startDate;
        let endDate = input.endDate;

        if (input.plan === "TRIAL") {
            // Trials are platform-provisioned: free, fixed length, fixed
            // quota. Caller-supplied amount/smsQuota/dates are ignored
            // for TRIAL so a school can't be granted an extended or paid
            // "trial" by mistake.
            amount = 0;
            smsQuota = settings.trialSmsQuota;
            startDate = startDate ?? today;
            endDate = addDays(startDate, settings.trialDays);
        } else {
            // Paid plans: SystemSettings pricing is the default, but
            // explicit overrides are allowed for negotiated/discounted
            // deals (see `note` — sales note / custom deal memo).
            const planPricing =
                planPricingFromSettings(settings)[
                    input.plan as keyof PlanPricing
                ];

            amount = amount ?? planPricing.price;
            smsQuota = smsQuota ?? planPricing.sms;
            startDate = startDate ?? today;
            endDate = endDate ?? addDays(startDate, DEFAULT_BILLING_CYCLE_DAYS);
        }

        return prisma.subscription.create({
            data: {
                schoolId: input.schoolId,
                plan: input.plan,
                smsQuota,
                startDate,
                endDate,
                amount,
                discountAmount: input.discountAmount,
                note: input.note,
            },
        });
    },

    async getSubscriptionOrThrow(id: string) {
        const subscription = await prisma.subscription.findUnique({
            where: { id },
        });
        if (!subscription) throw new Error("SUBSCRIPTION_NOT_FOUND");
        return subscription;
    },

    async updateSubscription(id: string, input: UpdateSubscriptionInput) {
        await this.getSubscriptionOrThrow(id);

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
                ...(input.endDate !== undefined
                    ? { endDate: input.endDate }
                    : {}),
                ...(input.amount !== undefined ? { amount: input.amount } : {}),
                ...(input.discountAmount !== undefined
                    ? { discountAmount: input.discountAmount }
                    : {}),
                ...(input.note !== undefined ? { note: input.note } : {}),
            },
        });
    },

    // ─── Billing ─────────────────────────────────────────────────

    async getBillingHistory(subscriptionId: string) {
        await this.getSubscriptionOrThrow(subscriptionId);

        return prisma.billingRecord.findMany({
            where: { subscriptionId },
            orderBy: { periodStart: "desc" },
        });
    },

    async createBillingRecord(
        subscriptionId: string,
        input: CreateBillingRecordInput,
    ) {
        await this.getSubscriptionOrThrow(subscriptionId);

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
    },

    // ─── Platform Dashboard ─────────────────────────────────────

    async getPlatformDashboard(): Promise<PlatformDashboardStats> {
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
                where: { paidAt: { gte: monthStart, lt: monthEnd } },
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
    },

    // ─── Platform Logo ───────────────────────────────────────────

    async uploadPlatformLogo(
        file: Express.Multer.File,
    ): Promise<PlatformLogoUploadResult> {
        const { url } = await uploadToCloudinary(
            file.buffer,
            file.originalname,
            "platform/branding",
        );

        await getSystemSettings(); // ensures the SYSTEM row exists before update

        await prisma.systemSettings.update({
            where: { id: SYSTEM_SETTINGS_ID },
            data: { platformLogoUrl: url },
        });

        return { platformLogoUrl: url };
    },
};
