/** @format */

import { Request, Response } from "express";
import { authService } from "./service";

// ─── POST /auth/login ──────────────────────────────────────────

export async function login(req: Request, res: Response): Promise<void> {
    const { phone, password } = req.body;

    if (!phone || !password) {
        res.status(400).json({
            success: false,
            message: "Validation error",
            errors: [
                !phone && { field: "phone", message: "Phone is required" },
                !password && {
                    field: "password",
                    message: "Password is required",
                },
            ].filter(Boolean),
        });
        return;
    }

    try {
        const data = await authService.login(phone, password);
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
    const { refreshToken } = req.body;

    if (!refreshToken) {
        res.status(400).json({
            success: false,
            message: "Validation error",
            errors: [
                { field: "refreshToken", message: "refreshToken is required" },
            ],
        });
        return;
    }

    try {
        const data = await authService.refresh(refreshToken);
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
    const { refreshToken } = req.body;

    if (!refreshToken) {
        res.status(400).json({
            success: false,
            message: "Validation error",
            errors: [
                { field: "refreshToken", message: "refreshToken is required" },
            ],
        });
        return;
    }

    await authService.logout(refreshToken);
    res.status(200).json({ success: true, message: "Logged out successfully" });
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
