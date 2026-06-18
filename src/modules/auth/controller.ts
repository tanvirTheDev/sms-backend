/** @format */

import { Request, Response } from "express";
import { authService } from "./service";
import { studentLoginSchema } from "./schema";
import {
    registerSchema,
    verifyPhoneSchema,
    loginSchema,
    refreshSchema,
    logoutSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    changePasswordSchema,
    resendOtpSchema,
} from "./schema";

// ─── Helpers ───────────────────────────────────────────────────

function validationError(res: Response, error: any) {
    res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.flatten(),
    });
}

function handleError(res: Response, err: any) {
    const CONFLICT_ERRORS = new Set([
        "PHONE_ALREADY_REGISTERED",
        "EMAIL_ALREADY_REGISTERED",
        "PHONE_ALREADY_VERIFIED",
    ]);
    const NOT_FOUND_ERRORS = new Set(["USER_NOT_FOUND"]);
    const UNAUTHORIZED_ERRORS = new Set([
        "INVALID_CREDENTIALS",
        "INVALID_REFRESH_TOKEN",
        "REFRESH_TOKEN_EXPIRED",
        "INVALID_OTP",
        "OTP_EXPIRED",
        "INVALID_CURRENT_PASSWORD",
    ]);
    const FORBIDDEN_ERRORS = new Set([
        "ACCOUNT_INACTIVE",
        "PHONE_NOT_VERIFIED",
    ]);

    if (CONFLICT_ERRORS.has(err.message)) {
        res.status(409).json({ success: false, message: err.message });
        return;
    }
    if (NOT_FOUND_ERRORS.has(err.message)) {
        res.status(404).json({ success: false, message: err.message });
        return;
    }
    if (UNAUTHORIZED_ERRORS.has(err.message)) {
        res.status(401).json({ success: false, message: err.message });
        return;
    }
    if (FORBIDDEN_ERRORS.has(err.message)) {
        res.status(403).json({ success: false, message: err.message });
        return;
    }

    console.error("[Auth Error]", err);
    res.status(500).json({ success: false, message: "Internal server error" });
}

// ══════════════════════════════════════════════════════════════
// PUBLIC
// ══════════════════════════════════════════════════════════════

export async function registerController(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const parsed = registerSchema.safeParse({ body: req.body });
        if (!parsed.success) return validationError(res, parsed.error);

        const { body } = parsed.data;
        const data = await authService.register(
            body.phone,
            body.password,
            body.email,
        );
        res.status(201).json({ success: true, message: data.message, data });
    } catch (err: any) {
        handleError(res, err);
    }
}

export async function verifyPhoneController(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const parsed = verifyPhoneSchema.safeParse({ body: req.body });
        if (!parsed.success) return validationError(res, parsed.error);

        const { body } = parsed.data;
        const data = await authService.verifyPhone(body.phone, body.otp);
        res.status(200).json({ success: true, message: data.message });
    } catch (err: any) {
        handleError(res, err);
    }
}

export async function loginController(
    req: Request,
    res: Response,
): Promise<void> {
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
        handleError(res, err);
    }
}

export async function refreshTokenController(
    req: Request,
    res: Response,
): Promise<void> {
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
        handleError(res, err);
    }
}

export async function forgotPasswordController(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const parsed = forgotPasswordSchema.safeParse({ body: req.body });
        if (!parsed.success) return validationError(res, parsed.error);

        const { body } = parsed.data;
        const data = await authService.forgotPassword(body.phone);
        res.status(200).json({ success: true, message: data.message });
    } catch (err: any) {
        handleError(res, err);
    }
}

export async function resetPasswordController(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const parsed = resetPasswordSchema.safeParse({ body: req.body });
        if (!parsed.success) return validationError(res, parsed.error);

        const { body } = parsed.data;
        const data = await authService.resetPassword(
            body.phone,
            body.otp,
            body.newPassword,
        );
        res.status(200).json({ success: true, message: data.message });
    } catch (err: any) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// PROTECTED
// ══════════════════════════════════════════════════════════════

export async function logoutController(
    req: Request,
    res: Response,
): Promise<void> {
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
        handleError(res, err);
    }
}

export async function changePasswordController(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const parsed = changePasswordSchema.safeParse({ body: req.body });
        if (!parsed.success) return validationError(res, parsed.error);

        const { body } = parsed.data;
        const data = await authService.changePassword(
            req.user!.userId,
            body.currentPassword,
            body.newPassword,
        );
        res.status(200).json({ success: true, message: data.message });
    } catch (err: any) {
        handleError(res, err);
    }
}

export async function getMeController(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const data = await authService.getMe(req.user!.userId);
        res.status(200).json({ success: true, data });
    } catch (err: any) {
        handleError(res, err);
    }
}

export async function resendOTPController(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const parsed = resendOtpSchema.safeParse({ body: req.body });
        if (!parsed.success) return validationError(res, parsed.error);

        const { body } = parsed.data;
        const data = await authService.resendOtp(body.phone, body.purpose);
        res.status(200).json({ success: true, message: data.message });
    } catch (err: any) {
        handleError(res, err);
    }
}

export async function logoutAllController(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        await authService.logoutAll(req.user!.userId);
        res.status(200).json({
            success: true,
            message: "All sessions terminated",
        });
    } catch (err: any) {
        res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
}

export const studentLogin = async (req: Request, res: Response) => {
    try {
        const parsed = studentLoginSchema.safeParse({ body: req.body });

        if (!parsed.success) {
            res.status(400).json({
                success: false,
                message: "Validation failed",
                errors: parsed.error.flatten(),
            });
            return;
        }

        const { loginId, schoolId, password } = parsed.data.body;

        const result = await authService.loginStudent(
            loginId,
            schoolId,
            password,
        );

        res.status(200).json({
            success: true,
            message: "Login successful",
            data: result,
        });
    } catch (error: any) {
        res.status(401).json({
            success: false,
            message: error.message ?? "Login failed",
        });
    }
};
