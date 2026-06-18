/** @format */

import { Request, Response, NextFunction } from "express";
import { authService } from "../modules/auth/service";
import { UserRole } from "../generated/prisma/enums";
import { prisma } from "../lib/prisma";

import rateLimit from "express-rate-limit";

// ─── Authenticate ──────────────────────────────────────────────

export function authenticate(
    req: Request,
    res: Response,
    next: NextFunction,
): void {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        res.status(401).json({
            success: false,
            message: "No token provided",
        });
        return;
    }

    const token = authHeader.split(" ")[1];

    try {
        req.user = authService.verifyAccessToken(token);
        next();
    } catch {
        res.status(401).json({
            success: false,
            message: "Invalid or expired token",
        });
    }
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

    // SUPER_ADMIN bypasses school check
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
// Use on student-facing routes after authenticate + authorize("STUDENT")
// Attaches the active Student enrollment row to req.student
// Every downstream handler uses req.student.id instead of userId directly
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
                schoolId: req.user.schoolId, // now narrowed to string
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
    windowMs: 60 * 1000, // 1 minute
    max: 30, // 30 requests per IP per minute
    message: {
        success: false,
        message: "Too many search requests. Please try again shortly.",
    },
    standardHeaders: true,
    legacyHeaders: false,
});
