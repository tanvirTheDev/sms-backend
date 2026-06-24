/** @format */

import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import { SubscriptionStatus, UserRole } from "../generated/prisma/enums";

// ─── Cache ────────────────────────────────────────────────────
// Avoid a DB hit on every single request for the same school.
// TTL: 5 minutes — short enough to reflect upgrades quickly,
// long enough to not hammer the DB.

interface CachedEntry {
    status: SubscriptionStatus;
    endDate: Date;
    expiresAt: number;
}

const cache = new Map<string, CachedEntry>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

async function getSubscriptionStatus(schoolId: string): Promise<{
    status: SubscriptionStatus;
    endDate: Date;
} | null> {
    const now = Date.now();
    const hit = cache.get(schoolId);
    if (hit && hit.expiresAt > now) {
        return { status: hit.status, endDate: hit.endDate };
    }

    const subscription = await prisma.subscription.findUnique({
        where: { schoolId },
        select: { status: true, endDate: true },
    });

    if (!subscription) return null;

    cache.set(schoolId, {
        status: subscription.status,
        endDate: subscription.endDate,
        expiresAt: now + CACHE_TTL_MS,
    });

    return subscription;
}

// Call this after updating a subscription so the next request
// reflects the change immediately instead of waiting 5 minutes.
export function invalidateSubscriptionCache(schoolId: string): void {
    cache.delete(schoolId);
}

// ─── Middleware ───────────────────────────────────────────────
// Mount this on every school-scoped router AFTER authenticate.
// It reads schoolId from req.params (mergeParams must be true).
//
// SUPER_ADMIN bypasses the check entirely — they manage the
// platform and must always be able to access any school.

export async function requireActiveSubscription(
    req: Request,
    res: Response,
    next: NextFunction,
): Promise<void> {
    const user = (req as any).user as {
        id: string;
        role: UserRole;
        schoolId: string | null;
    };

    // Super admin always passes
    if (user?.role === UserRole.SUPER_ADMIN) {
        next();
        return;
    }

    const schoolId = req.params.schoolId;

    if (!schoolId) {
        next();
        return;
    }

    if (Array.isArray(schoolId)) {
        next(new Error("Invalid schoolId"));
        return;
    }

    try {
        const subscription = await getSubscriptionStatus(schoolId);

        // No subscription row at all
        if (!subscription) {
            res.status(402).json({
                success: false,
                code: "NO_SUBSCRIPTION",
                message:
                    "This school does not have an active subscription. Please contact EduManage support.",
            });
            return;
        }

        const now = new Date();

        // Subscription exists but end date has passed — auto-expire it
        // (the cron job should do this but this is a safety net)
        if (
            subscription.status === SubscriptionStatus.ACTIVE &&
            subscription.endDate < now
        ) {
            // Fire and forget — don't await, don't fail the request over this
            prisma.subscription
                .update({
                    where: { schoolId },
                    data: { status: SubscriptionStatus.EXPIRED },
                })
                .then(() => invalidateSubscriptionCache(schoolId))
                .catch((e) =>
                    console.error("[subscription] auto-expire failed:", e),
                );

            res.status(402).json({
                success: false,
                code: "SUBSCRIPTION_EXPIRED",
                message:
                    "Your subscription has expired. Please renew to continue using EduManage.",
            });
            return;
        }

        // Explicitly expired / suspended / cancelled
        if (subscription.status === SubscriptionStatus.EXPIRED) {
            res.status(402).json({
                success: false,
                code: "SUBSCRIPTION_EXPIRED",
                message:
                    "Your subscription has expired. Please renew to continue using EduManage.",
            });
            return;
        }

        if (subscription.status === SubscriptionStatus.SUSPENDED) {
            res.status(402).json({
                success: false,
                code: "SUBSCRIPTION_SUSPENDED",
                message:
                    "Your subscription has been suspended. Please contact EduManage support.",
            });
            return;
        }

        if (subscription.status === SubscriptionStatus.CANCELLED) {
            res.status(402).json({
                success: false,
                code: "SUBSCRIPTION_CANCELLED",
                message:
                    "Your subscription has been cancelled. Please contact EduManage support.",
            });
            return;
        }

        // ACTIVE — allow through
        next();
    } catch (err) {
        console.error("[subscription guard] error:", err);
        // Fail open — don't block users if the subscription check itself fails
        // Change to fail closed (403) if you prefer strict enforcement
        next();
    }
}
