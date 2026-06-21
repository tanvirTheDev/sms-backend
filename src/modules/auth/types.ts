/** @format */

import { UserRole } from "../../generated/prisma/enums";

// ─── JWT Payload ───────────────────────────────────────────────
export interface JwtPayload {
    userId: string;
    role: UserRole;
    schoolId: string | null;
    isVerified: boolean;
    iat?: number;
    exp?: number;
}

// ─── Responses ─────────────────────────────────────────────────
export interface UserProfileResponse {
    id: string;
    phone: string;
    email: string | null;
    role: UserRole;
    schoolId: string | null;
    staffId: string | null;
    studentId: string | null;
    isActive: boolean;
    isVerified: boolean;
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
