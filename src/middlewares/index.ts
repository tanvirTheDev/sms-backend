/** @format */

import { Request, Response, NextFunction } from "express";
import { authService } from "../modules/auth/service";
import { UserRole } from "../generated/prisma/enums";
import { prisma } from "../lib/prisma";

import rateLimit from "express-rate-limit";

// ─── Maintenance mode (cached) ──────────────────────────────────
// Module-level cache refreshed at most once every 60s, so we don't
// hit SystemSettings on every single request. Fails open on DB
// errors — a transient DB hiccup should never lock the whole
// platform out via a false-positive maintenance block.

interface MaintenanceState {
    maintenanceMode: boolean;
    maintenanceAllowAdmin: boolean;
    maintenanceMessage: string | null;
}

const MAINTENANCE_CACHE_TTL_MS = 60 * 1000;
const DEFAULT_MAINTENANCE_STATE: MaintenanceState = {
    maintenanceMode: false,
    maintenanceAllowAdmin: true,
    maintenanceMessage: null,
};

let maintenanceCache: MaintenanceState | null = null;
let maintenanceCacheExpiresAt = 0;

async function getMaintenanceState(): Promise<MaintenanceState> {
    const now = Date.now();
    if (maintenanceCache && now < maintenanceCacheExpiresAt) {
        return maintenanceCache;
    }

    try {
        const settings = await prisma.systemSettings.findUnique({
            where: { id: "SYSTEM" },
            select: {
                maintenanceMode: true,
                maintenanceAllowAdmin: true,
                maintenanceMessage: true,
            },
        });

        maintenanceCache = {
            maintenanceMode: settings?.maintenanceMode ?? false,
            maintenanceAllowAdmin: settings?.maintenanceAllowAdmin ?? true,
            maintenanceMessage: settings?.maintenanceMessage ?? null,
        };
        maintenanceCacheExpiresAt = now + MAINTENANCE_CACHE_TTL_MS;
    } catch (err) {
        // DB unreachable — keep serving the last known state if we
        // have one. If we've never successfully fetched it, fail
        // open (maintenance off) rather than locking everyone out.
        console.error("[maintenance] failed to refresh state:", err);
        if (!maintenanceCache) {
            maintenanceCache = { ...DEFAULT_MAINTENANCE_STATE };
        }
        // Don't extend expiry on failure — retry on the next request
        // instead of waiting out the full 60s with stale failed state.
    }

    return maintenanceCache;
}

// Exposed for ops/debugging — lets a super-admin endpoint force an
// immediate refresh right after toggling maintenanceMode, instead
// of waiting up to 60s for the cache to expire naturally.
export function invalidateMaintenanceCache(): void {
    maintenanceCacheExpiresAt = 0;
}

// ─── Authenticate ──────────────────────────────────────────────

export async function authenticate(
    req: Request,
    res: Response,
    next: NextFunction,
): Promise<void> {
    const authHeader = req.headers.authorization;

    // Try to resolve the user first (without failing the request yet)
    // so the maintenance check below can know whether this caller is
    // an admin entitled to bypass the lockout.
    let user: ReturnType<typeof authService.verifyAccessToken> | null = null;
    let tokenWasInvalid = false;

    if (authHeader?.startsWith("Bearer ")) {
        const token = authHeader.split(" ")[1];
        try {
            user = authService.verifyAccessToken(token);
        } catch {
            tokenWasInvalid = true;
        }
    }

    // ── 1. Maintenance mode ─────────────────────────────────────
    const maintenance = await getMaintenanceState();
    if (maintenance.maintenanceMode) {
        const isExemptAdmin =
            maintenance.maintenanceAllowAdmin &&
            user?.role === UserRole.SUPER_ADMIN;

        if (!isExemptAdmin) {
            res.status(503).json({
                success: false,
                message:
                    maintenance.maintenanceMessage ??
                    "System under maintenance",
            });
            return;
        }
    }

    // ── Normal auth flow (unchanged) ──────────────────────────────
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        res.status(401).json({
            success: false,
            message: "No token provided",
        });
        return;
    }

    if (tokenWasInvalid || !user) {
        res.status(401).json({
            success: false,
            message: "Invalid or expired token",
        });
        return;
    }

    req.user = user;
    next();
}

// ─── Require Verified Phone ────────────────────────────────────

export function requireVerified(
    req: Request,
    res: Response,
    next: NextFunction,
): void {
    if (!req.user?.isVerified) {
        res.status(403).json({
            success: false,
            message: "Phone number not verified",
        });
        return;
    }
    next();
}

// ─── Authorize by Role ─────────────────────────────────────────

export function authorize(...roles: UserRole[]) {
    return (req: Request, res: Response, next: NextFunction): void => {
        if (!req.user) {
            res.status(401).json({ success: false, message: "Unauthorized" });
            return;
        }
        if (!roles.includes(req.user.role)) {
            res.status(403).json({ success: false, message: "Forbidden" });
            return;
        }
        next();
    };
}

// ─── Authorize School Access ───────────────────────────────────

export function authorizeSchool(
    req: Request,
    res: Response,
    next: NextFunction,
): void {
    if (!req.user) {
        res.status(401).json({ success: false, message: "Unauthorized" });
        return;
    }

    if (req.user.role === UserRole.SUPER_ADMIN) {
        next();
        return;
    }

    const schoolId = req.params.schoolId;

    if (!schoolId) {
        res.status(400).json({
            success: false,
            message: "schoolId is required",
        });
        return;
    }

    if (req.user.schoolId !== schoolId) {
        res.status(403).json({ success: false, message: "Forbidden" });
        return;
    }

    next();
}

// ─── Resolve Student ───────────────────────────────────────────

export async function resolveStudent(
    req: Request,
    res: Response,
    next: NextFunction,
): Promise<void> {
    if (!req.user) {
        res.status(401).json({ success: false, message: "Unauthorized" });
        return;
    }

    if (!req.user.schoolId) {
        res.status(403).json({
            success: false,
            message: "No school associated with this account",
        });
        return;
    }

    try {
        const student = await prisma.student.findFirst({
            where: {
                userId: req.user.userId,
                schoolId: req.user.schoolId,
                isActive: true,
            },
        });

        if (!student) {
            res.status(403).json({
                success: false,
                message: "No active enrollment found for this student",
            });
            return;
        }

        req.student = student;
        next();
    } catch {
        res.status(500).json({
            success: false,
            message: "Failed to resolve student enrollment",
        });
    }
}

export const searchRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    message: {
        success: false,
        message: "Too many search requests. Please try again shortly.",
    },
    standardHeaders: true,
    legacyHeaders: false,
});

export const resendOtpRateLimiter = rateLimit({
    windowMs: 5 * 60 * 1000, // 5 minutes
    max: 5,
    message: {
        success: false,
        message: "OTP_RATE_LIMIT_EXCEEDED",
    },
    standardHeaders: true,
    legacyHeaders: false,
    // Count every request against the limit, including ones rejected
    // by the OTP service's own OTP_SEND_TOO_SOON business rule. If
    // those didn't count, an attacker could fire unlimited requests
    // that get rejected for that reason and never trip the IP limiter
    // — the two guards would stop overlapping where it matters most.
    skipSuccessfulRequests: false,
    skipFailedRequests: false,
});
