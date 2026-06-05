/** @format */

import { Request, Response } from "express";
import { authService } from "./service";

// ─── POST /auth/login ──────────────────────────────────────────

export async function login(req: Request, res: Response): Promise<void> {
    try {
        const data = await authService.login(req.body.phone, req.body.password);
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
        const data = await authService.refresh(req.body.refreshToken);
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
    await authService.logout(req.body.refreshToken);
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
