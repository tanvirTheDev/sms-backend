/** @format */

import { z } from "zod";

// ─── Shared ────────────────────────────────────────────────────

const phoneSchema = z
    .string({ message: "Phone is required" })
    .trim()
    .regex(/^01[3-9]\d{8}$/, "Enter a valid Bangladeshi phone number");

const passwordSchema = z
    .string({ message: "Password is required" })
    .min(6, "Password must be at least 6 characters");

const otpSchema = z
    .string({ message: "OTP is required" })
    .length(6, "OTP must be 6 digits")
    .regex(/^\d{6}$/, "OTP must be numeric");

// ─── Register ──────────────────────────────────────────────────

export const registerSchema = z.object({
    body: z
        .object({
            phone: phoneSchema,
            password: passwordSchema,
            confirmPassword: z.string({
                message: "Confirm password is required",
            }),
            email: z.string().email("Enter a valid email").optional(),
        })
        .refine((data) => data.password === data.confirmPassword, {
            message: "Passwords do not match",
            path: ["confirmPassword"],
        }),
});

// ─── Verify Phone ──────────────────────────────────────────────

export const verifyPhoneSchema = z.object({
    body: z.object({
        phone: phoneSchema,
        otp: otpSchema,
    }),
});

// ─── Login ─────────────────────────────────────────────────────

export const loginSchema = z.object({
    body: z.object({
        phone: phoneSchema,
        password: passwordSchema,
    }),
});

// ─── Refresh ───────────────────────────────────────────────────

export const refreshSchema = z.object({
    body: z.object({
        refreshToken: z
            .string({ message: "refreshToken is required" })
            .min(1, "refreshToken is required"),
    }),
});

// ─── Logout ────────────────────────────────────────────────────

export const logoutSchema = z.object({
    body: z.object({
        refreshToken: z
            .string({ message: "refreshToken is required" })
            .min(1, "refreshToken is required"),
    }),
});

// ─── Forgot Password ───────────────────────────────────────────

export const forgotPasswordSchema = z.object({
    body: z.object({
        phone: phoneSchema,
    }),
});

// ─── Reset Password ────────────────────────────────────────────

export const resetPasswordSchema = z.object({
    body: z
        .object({
            phone: phoneSchema,
            otp: otpSchema,
            newPassword: passwordSchema,
            confirmPassword: z.string({
                message: "Confirm password is required",
            }),
        })
        .refine((data) => data.newPassword === data.confirmPassword, {
            message: "Passwords do not match",
            path: ["confirmPassword"],
        }),
});

// ─── Change Password ───────────────────────────────────────────

export const changePasswordSchema = z.object({
    body: z
        .object({
            currentPassword: z
                .string({ message: "Current password is required" })
                .min(1, "Current password is required"),
            newPassword: passwordSchema,
            confirmPassword: z.string({
                message: "Confirm password is required",
            }),
        })
        .refine((data) => data.newPassword === data.confirmPassword, {
            message: "Passwords do not match",
            path: ["confirmPassword"],
        })
        .refine((data) => data.currentPassword !== data.newPassword, {
            message: "New password must be different from current password",
            path: ["newPassword"],
        }),
});

// ─── resend otp ───────────────────────────────────────────
export const resendOtpSchema = z.object({
    body: z.object({
        phone: phoneSchema,
        purpose: z.enum(
            [
                "PHONE_VERIFICATION",
                "PASSWORD_RESET",
                "LOGIN",
                "EMAIL_VERIFICATION",
            ],
            {
                message: "purpose must be PHONE_VERIFICATION or PASSWORD_RESET",
            },
        ),
    }),
});

export const studentLoginSchema = z.object({
    body: z.object({
        loginId: z.string().min(1, "loginId is required").trim(),
        schoolId: z.string().cuid("Invalid schoolId"),
        password: z.string().min(1, "password is required"),
    }),
});

export type ResendOtpInput = z.infer<typeof resendOtpSchema>["body"];
// ─── Inferred Types ────────────────────────────────────────────

export type RegisterInput = z.infer<typeof registerSchema>["body"];
export type VerifyPhoneInput = z.infer<typeof verifyPhoneSchema>["body"];
export type LoginInput = z.infer<typeof loginSchema>["body"];
export type RefreshInput = z.infer<typeof refreshSchema>["body"];
export type LogoutInput = z.infer<typeof logoutSchema>["body"];
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>["body"];
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>["body"];
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>["body"];
