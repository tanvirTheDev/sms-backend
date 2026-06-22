/** @format */

import { Request, Response } from "express";
import { saasService } from "./services";
import {
    listSubscriptionsSchema,
    createSubscriptionSchema,
    updateSubscriptionSchema,
    subscriptionIdParamSchema,
    getBillingHistorySchema,
    createBillingRecordSchema,
    uploadPlatformLogoSchema,
} from "./schema";

// ─── Helpers ───────────────────────────────────────────────────

function handleError(res: Response, err: any) {
    const CONFLICT_ERRORS = new Set(["SUBSCRIPTION_ALREADY_EXISTS"]);
    const NOT_FOUND_ERRORS = new Set([
        "SCHOOL_NOT_FOUND",
        "SUBSCRIPTION_NOT_FOUND",
    ]);

    if (CONFLICT_ERRORS.has(err.message)) {
        res.status(409).json({ success: false, message: err.message });
        return;
    }
    if (NOT_FOUND_ERRORS.has(err.message)) {
        res.status(404).json({ success: false, message: err.message });
        return;
    }

    console.error(err);
    res.status(500).json({ success: false, message: "Internal server error" });
}

function validationError(res: Response, error: any) {
    res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.flatten(),
    });
}

// ══════════════════════════════════════════════════════════════
// SUBSCRIPTION
// ══════════════════════════════════════════════════════════════

export async function listSubscriptions(req: Request, res: Response) {
    try {
        const parsed = listSubscriptionsSchema.safeParse({ query: req.query });
        if (!parsed.success) return validationError(res, parsed.error);

        const result = await saasService.listSubscriptions(parsed.data.query);
        res.status(200).json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createSubscription(req: Request, res: Response) {
    try {
        const parsed = createSubscriptionSchema.safeParse({ body: req.body });
        if (!parsed.success) return validationError(res, parsed.error);

        const data = await saasService.createSubscription(parsed.data.body);
        res.status(201).json({
            success: true,
            message: "Subscription created",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateSubscription(req: Request, res: Response) {
    try {
        const parsed = updateSubscriptionSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await saasService.updateSubscription(params.id, body);
        res.status(200).json({
            success: true,
            message: "Subscription updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// BILLING RECORD
// ══════════════════════════════════════════════════════════════

export async function getBillingHistory(req: Request, res: Response) {
    try {
        const parsed = getBillingHistorySchema.safeParse({
            params: req.params,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const data = await saasService.getBillingHistory(parsed.data.params.id);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createBillingRecord(req: Request, res: Response) {
    try {
        const parsed = createBillingRecordSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await saasService.createBillingRecord(params.id, body);
        res.status(201).json({
            success: true,
            message: "Billing record added",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// PLATFORM DASHBOARD & PLANS
// ══════════════════════════════════════════════════════════════

export async function getPlatformDashboard(_req: Request, res: Response) {
    try {
        const data = await saasService.getPlatformDashboard();
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

// Public — no auth. Shown on the pricing page / onboarding flow
// before a school has an account.
export async function getPlans(_req: Request, res: Response) {
    try {
        const data = await saasService.getPlanPricing();
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// PLATFORM LOGO
// ══════════════════════════════════════════════════════════════

export async function uploadPlatformLogo(req: Request, res: Response) {
    try {
        const parsed = uploadPlatformLogoSchema.safeParse({ body: req.body });
        if (!parsed.success) return validationError(res, parsed.error);

        if (!req.file) {
            res.status(400).json({
                success: false,
                message: "No file uploaded",
            });
            return;
        }

        const data = await saasService.uploadPlatformLogo(req.file);
        res.status(200).json({
            success: true,
            message: "Platform logo updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}
