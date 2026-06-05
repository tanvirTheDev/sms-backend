/** @format */

import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
// import { prisma } from "../lib/prisma";
import { JwtPayload, LoginResponse, UserProfileResponse } from "./types";
import { prisma } from "../../lib/prisma";

const ACCESS_TOKEN_SECRET = process.env.JWT_ACCESS_SECRET!;
const REFRESH_TOKEN_SECRET = process.env.JWT_REFRESH_SECRET!;
const ACCESS_TOKEN_EXPIRES = process.env.JWT_ACCESS_EXPIRES || "15m";
const REFRESH_TOKEN_EXPIRES_DAYS = parseInt(
    process.env.JWT_REFRESH_EXPIRES_DAYS || "30",
);

// ─── Token Helpers ─────────────────────────────────────────────

function generateAccessToken(payload: JwtPayload): string {
    return jwt.sign(payload, ACCESS_TOKEN_SECRET, {
        expiresIn: ACCESS_TOKEN_EXPIRES,
    } as jwt.SignOptions);
}

function generateRefreshToken(): string {
    return crypto.randomBytes(64).toString("hex");
}

function verifyAccessToken(token: string): JwtPayload {
    return jwt.verify(token, ACCESS_TOKEN_SECRET) as JwtPayload;
}

// ─── Auth Service ──────────────────────────────────────────────

export const authService = {
    async login(phone: string, password: string): Promise<LoginResponse> {
        // 1. Find user by phone
        const user = await prisma.user.findUnique({
            where: { phone },
        });

        if (!user) {
            throw new Error("INVALID_CREDENTIALS");
        }

        if (!user.isActive) {
            throw new Error("ACCOUNT_INACTIVE");
        }

        // 2. Verify password
        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) {
            throw new Error("INVALID_CREDENTIALS");
        }

        // 3. Generate tokens
        const payload: JwtPayload = {
            userId: user.id,
            role: user.role,
            schoolId: user.schoolId,
        };

        const accessToken = generateAccessToken(payload);
        const refreshTokenValue = generateRefreshToken();

        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRES_DAYS);

        // 4. Store refresh token
        await prisma.refreshToken.create({
            data: {
                userId: user.id,
                token: refreshTokenValue,
                expiresAt,
            },
        });

        const userProfile: UserProfileResponse = {
            id: user.id,
            phone: user.phone,
            email: user.email,
            role: user.role,
            schoolId: user.schoolId,
            isActive: user.isActive,
        };

        return {
            accessToken,
            refreshToken: refreshTokenValue,
            user: userProfile,
        };
    },

    async refresh(refreshToken: string): Promise<LoginResponse> {
        // 1. Find refresh token in DB
        const stored = await prisma.refreshToken.findUnique({
            where: { token: refreshToken },
            include: { user: true },
        });

        if (!stored) {
            throw new Error("INVALID_REFRESH_TOKEN");
        }

        if (stored.expiresAt < new Date()) {
            // Clean up expired token
            await prisma.refreshToken.delete({ where: { id: stored.id } });
            throw new Error("REFRESH_TOKEN_EXPIRED");
        }

        if (!stored.user.isActive) {
            throw new Error("ACCOUNT_INACTIVE");
        }

        // 2. Rotate refresh token — delete old, issue new
        await prisma.refreshToken.delete({ where: { id: stored.id } });

        const newRefreshToken = generateRefreshToken();
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRES_DAYS);

        await prisma.refreshToken.create({
            data: {
                userId: stored.user.id,
                token: newRefreshToken,
                expiresAt,
            },
        });

        // 3. New access token
        const payload: JwtPayload = {
            userId: stored.user.id,
            role: stored.user.role,
            schoolId: stored.user.schoolId,
        };

        const accessToken = generateAccessToken(payload);

        const userProfile: UserProfileResponse = {
            id: stored.user.id,
            phone: stored.user.phone,
            email: stored.user.email,
            role: stored.user.role,
            schoolId: stored.user.schoolId,
            isActive: stored.user.isActive,
        };

        return {
            accessToken,
            refreshToken: newRefreshToken,
            user: userProfile,
        };
    },

    async logout(refreshToken: string): Promise<void> {
        // Silently ignore if token not found — idempotent logout
        await prisma.refreshToken
            .delete({ where: { token: refreshToken } })
            .catch(() => {});
    },

    async getMe(userId: string): Promise<UserProfileResponse> {
        const user = await prisma.user.findUnique({
            where: { id: userId },
        });

        if (!user) {
            throw new Error("USER_NOT_FOUND");
        }

        return {
            id: user.id,
            phone: user.phone,
            email: user.email,
            role: user.role,
            schoolId: user.schoolId,
            isActive: user.isActive,
        };
    },

    // ── Exposed for middleware ────────────────────────────────────
    verifyAccessToken,
};
