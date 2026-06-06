/** @format */

import { Request, Response } from "express";
import { authService } from "./service";
import { loginSchema, refreshSchema, logoutSchema } from "./schema";

// ─── Validation Helper ─────────────────────────────────────────

function validationError(res: Response, error: any) {
    res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.flatten(),
    });
}

// ─── POST /auth/login ──────────────────────────────────────────

export async function login(req: Request, res: Response): Promise<void> {
    try {
        const parsed = loginSchema.safeParse({ body: req.body });
        if (!parsed.success) return validationError(res, parsed.error);

        const { body } = parsed.data;
        const data = await authService.login(body.phone, body.password);
        res.status(200).json({
            success: true,
            message: "Login successful",
            data,
        });
    } catch (err: any) {
        if (err.message === "INVALID_CREDENTIALS") {
            res.status(401).json({
                success: false,
                message: "Invalid phone or password",
            });
            return;
        }
        if (err.message === "ACCOUNT_INACTIVE") {
            res.status(403).json({
                success: false,
                message: "Account is inactive",
            });
            return;
        }
        res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
}

// ─── POST /auth/refresh ────────────────────────────────────────

export async function refresh(req: Request, res: Response): Promise<void> {
    try {
        const parsed = refreshSchema.safeParse({ body: req.body });
        if (!parsed.success) return validationError(res, parsed.error);

        const { body } = parsed.data;
        const data = await authService.refresh(body.refreshToken);
        res.status(200).json({
            success: true,
            message: "Token refreshed",
            data,
        });
    } catch (err: any) {
        if (
            err.message === "INVALID_REFRESH_TOKEN" ||
            err.message === "REFRESH_TOKEN_EXPIRED"
        ) {
            res.status(401).json({
                success: false,
                message: "Invalid or expired refresh token",
            });
            return;
        }
        if (err.message === "ACCOUNT_INACTIVE") {
            res.status(403).json({
                success: false,
                message: "Account is inactive",
            });
            return;
        }
        res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
}

// ─── POST /auth/logout ─────────────────────────────────────────

export async function logout(req: Request, res: Response): Promise<void> {
    try {
        const parsed = logoutSchema.safeParse({ body: req.body });
        if (!parsed.success) return validationError(res, parsed.error);

        const { body } = parsed.data;
        await authService.logout(body.refreshToken);
        res.status(200).json({
            success: true,
            message: "Logged out successfully",
        });
    } catch (err: any) {
        res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
}

// ─── GET /auth/me ──────────────────────────────────────────────

export async function getMe(req: Request, res: Response): Promise<void> {
    try {
        const data = await authService.getMe(req.user!.userId);
        res.status(200).json({ success: true, data });
    } catch (err: any) {
        if (err.message === "USER_NOT_FOUND") {
            res.status(404).json({ success: false, message: "User not found" });
            return;
        }
        res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
}
