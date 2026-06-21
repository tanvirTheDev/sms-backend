/** @format */

import type { Request, Response } from "express";

import {
    listSubscriptionsSchema,
    createSubscriptionSchema,
    updateSubscriptionSchema,
    getBillingHistorySchema,
    createBillingRecordSchema,
} from "./schema";
import { handleError } from "../../utils/response";
import { saasService } from "./services";

// ─── POST /saas/subscriptions ────────────────────────────────────
async function createSubscription(req: Request, res: Response) {
    const result = createSubscriptionSchema.safeParse({ body: req.body });

    if (!result.success) {
        return handleError(res, result.error);
    }

    try {
        const subscription = await saasService.createSubscription(
            result.data.body,
        );

        return res.status(201).json({
            success: true,
            message: "Subscription created",
            data: subscription,
        });
    } catch (err) {
        return handleError(res, err);
    }
}

// ─── GET /saas/subscriptions ──────────────────────────────────────
async function listSubscriptions(req: Request, res: Response) {
    const result = listSubscriptionsSchema.safeParse({ query: req.query });

    if (!result.success) {
        return handleError(res, result.error);
    }

    try {
        const { page, limit, status, plan } = result.data.query;
        const { data, meta } = await saasService.listSubscriptions({
            page,
            limit,
            status,
            plan,
        });

        return res.status(200).json({ success: true, data, meta });
    } catch (err) {
        return handleError(res, err);
    }
}

// ─── PATCH /saas/subscriptions/:id ────────────────────────────────
async function updateSubscription(req: Request, res: Response) {
    const result = updateSubscriptionSchema.safeParse({
        params: req.params,
        body: req.body,
    });

    if (!result.success) {
        return handleError(res, result.error);
    }

    try {
        const subscription = await saasService.updateSubscription(
            result.data.params.id,
            result.data.body,
        );

        return res.status(200).json({
            success: true,
            message: "Subscription updated",
            data: subscription,
        });
    } catch (err) {
        return handleError(res, err);
    }
}

// ─── GET /saas/subscriptions/:id/billing ──────────────────────────
async function getBillingHistory(req: Request, res: Response) {
    const result = getBillingHistorySchema.safeParse({ params: req.params });

    if (!result.success) {
        return handleError(res, result.error);
    }

    try {
        const billingHistory = await saasService.getBillingHistory(
            result.data.params.id,
        );

        return res.status(200).json({ success: true, data: billingHistory });
    } catch (err) {
        return handleError(res, err);
    }
}

// ─── POST /saas/subscriptions/:id/billing ─────────────────────────
async function createBillingRecord(req: Request, res: Response) {
    const result = createBillingRecordSchema.safeParse({
        params: req.params,
        body: req.body,
    });

    if (!result.success) {
        return handleError(res, result.error);
    }

    try {
        const record = await saasService.createBillingRecord(
            result.data.params.id,
            result.data.body,
        );

        return res.status(201).json({
            success: true,
            message: "Billing record added",
            data: record,
        });
    } catch (err) {
        return handleError(res, err);
    }
}

// ─── GET /saas/dashboard ───────────────────────────────────────────
async function getPlatformDashboard(_req: Request, res: Response) {
    try {
        const stats = await saasService.getPlatformDashboard();
        return res.status(200).json({ success: true, data: stats });
    } catch (err) {
        return handleError(res, err);
    }
}

// ─── GET /saas/plans ────────────────────────────────────────────────
// Public — no auth. Shown on the pricing page / onboarding flow before
// a school has an account, so this must not require a Bearer token.
async function getPlans(_req: Request, res: Response) {
    try {
        const pricing = await saasService.getPlanPricing();
        return res.status(200).json({ success: true, data: pricing });
    } catch (err) {
        return handleError(res, err);
    }
}

export const saasController = {
    createSubscription,
    listSubscriptions,
    updateSubscription,
    getBillingHistory,
    createBillingRecord,
    getPlatformDashboard,
    getPlans,
};
