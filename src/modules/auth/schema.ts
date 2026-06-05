/** @format */

import { z } from "zod";

export const loginSchema = z.object({
    body: z.object({
        phone: z
            .string({ message: "Phone is required" })
            .trim()
            .regex(/^01[3-9]\d{8}$/, "Enter a valid Bangladeshi phone number"),
        password: z
            .string({ message: "Password is required" })
            .min(6, "Password must be at least 6 characters"),
    }),
});

export const refreshSchema = z.object({
    body: z.object({
        refreshToken: z
            .string({ message: "refreshToken is required" })
            .min(1, "refreshToken is required"),
    }),
});

export const logoutSchema = z.object({
    body: z.object({
        refreshToken: z
            .string({ message: "refreshToken is required" })
            .min(1, "refreshToken is required"),
    }),
});

export type LoginInput = z.infer<typeof loginSchema>["body"];
export type RefreshInput = z.infer<typeof refreshSchema>["body"];
export type LogoutInput = z.infer<typeof logoutSchema>["body"];
