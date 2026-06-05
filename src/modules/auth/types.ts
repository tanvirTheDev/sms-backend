/** @format */

import { UserRole } from "../../generated/prisma/enums";

// ─── JWT Payload ───────────────────────────────────────────────
export interface JwtPayload {
    userId: string;
    role: UserRole;
    schoolId: string | null;
    iat?: number;
    exp?: number;
}

// ─── Request Bodies ────────────────────────────────────────────
export interface LoginBody {
    phone: string;
    password: string;
}

export interface RefreshTokenBody {
    refreshToken: string;
}

// ─── Responses ────────────────────────────────────────────────
export interface UserProfileResponse {
    id: string;
    phone: string;
    email: string | null;
    role: UserRole;
    schoolId: string | null;
    isActive: boolean;
}

export interface LoginResponse {
    accessToken: string;
    refreshToken: string;
    user: UserProfileResponse;
}

// ─── Express augmentation ──────────────────────────────────────
declare global {
    namespace Express {
        interface Request {
            user?: JwtPayload;
        }
    }
}
