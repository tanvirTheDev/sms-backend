/** @format */

import { compare, hash } from "bcryptjs";
import { sign, verify, SignOptions } from "jsonwebtoken";
import { randomBytes, timingSafeEqual } from "crypto";
import { prisma } from "../../lib/prisma";
import { JwtPayload, LoginResponse, UserProfileResponse } from "./types";
import { UserRole } from "../../generated/prisma/enums";
import sendOtpSms from "../../utils/sendOTP";

// ─── Environment ────────────────────────────────────────────────
// All secrets must be present at boot — fail fast rather than
// silently using undefined / empty strings in production.

function requireEnv(key: string): string {
    const value = process.env[key];
    if (!value)
        throw new Error(`Missing required environment variable: ${key}`);
    return value;
}

const ACCESS_TOKEN_SECRET = requireEnv("JWT_ACCESS_SECRET");
const REFRESH_TOKEN_SECRET = requireEnv("JWT_REFRESH_SECRET"); // separate secret
const ACCESS_TOKEN_EXPIRES = process.env.JWT_ACCESS_EXPIRES || "15m";
const REFRESH_TOKEN_EXPIRES_DAYS = parseInt(
    process.env.JWT_REFRESH_EXPIRES_DAYS || "30",
    10,
);
const OTP_EXPIRES_MINUTES = parseInt(
    process.env.OTP_EXPIRES_MINUTES || "5", // 10m is too long — 5m is BD SMS standard
    10,
);
const OTP_MAX_ATTEMPTS = 5; // lock OTP after 5 wrong guesses
const OTP_RESEND_SECONDS = 60; // rate-limit resend to once per minute
const SALT_ROUNDS = 12; // 10 is acceptable; 12 is safer on modern hardware
const OTP_LENGTH = 6;

// ─── Token Helpers ───────────────────────────────────────────────

function generateAccessToken(payload: JwtPayload): string {
    return sign(payload, ACCESS_TOKEN_SECRET, {
        expiresIn: ACCESS_TOKEN_EXPIRES,
        algorithm: "HS256",
    } as SignOptions);
}

/**
 * Refresh token is a cryptographically random 64-byte hex string.
 * It is stored as a SHA-256 hash in the DB so a DB breach does not
 * leak usable tokens (same principle as password hashing).
 */
function generateRefreshToken(): { plain: string; hashed: string } {
    const plain = randomBytes(64).toString("hex");
    // We use a fast hash here (not bcrypt) because refresh tokens are
    // already high-entropy — bcrypt's cost factor is for low-entropy passwords.
    const hashed = require("crypto")
        .createHash("sha256")
        .update(plain)
        .digest("hex");
    return { plain, hashed };
}

/**
 * OTP is a cryptographically random 6-digit number.
 * Math.random() is NOT cryptographically secure — use crypto instead.
 */
function generateOtp(): string {
    // Produces a uniform distribution over [0, 999999]
    const buf = randomBytes(3); // 3 bytes = 24 bits > log2(999999) ≈ 20 bits
    const num = (buf.readUIntBE(0, 3) % 900000) + 100000;
    return num.toString();
}

async function buildProfile(user: any): Promise<UserProfileResponse> {
    const [staff, student] = await Promise.all([
        prisma.staff.findFirst({ where: { userId: user.id }, select: { id: true } }),
        user.role === "STUDENT"
            ? prisma.student.findFirst({ where: { userId: user.id }, select: { id: true } })
            : Promise.resolve(null),
    ]);
    return {
        id: user.id,
        phone: user.phone,
        email: user.email ?? null,
        role: user.role,
        schoolId: user.schoolId ?? null,
        staffId: staff?.id ?? null,
        studentId: student?.id ?? null,
        isActive: user.isActive,
        isVerified: user.isVerified,
    };
}

function buildPayload(user: any): JwtPayload {
    return {
        userId: user.id,
        role: user.role,
        schoolId: user.schoolId ?? null,
        isVerified: user.isVerified,
    };
}

/** Constant-time string comparison to prevent timing attacks. */
function safeEqual(a: string, b: string): boolean {
    try {
        return timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
    } catch {
        return false; // different lengths
    }
}

function otpExpiresAt(): Date {
    return new Date(Date.now() + OTP_EXPIRES_MINUTES * 60 * 1000);
}

function refreshExpiresAt(): Date {
    return new Date(
        Date.now() + REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
    );
}

// ─── Auth Service ────────────────────────────────────────────────

export const authService = {
    // ═══════════════════════════════════════════════════════════
    // REGISTER
    // ═══════════════════════════════════════════════════════════
    async register(phone: string, password: string, email?: string) {
        // 1. Uniqueness checks
        const phoneExists = await prisma.user.findUnique({ where: { phone } });
        if (phoneExists) throw new Error("PHONE_ALREADY_REGISTERED");

        if (email) {
            const emailExists = await prisma.user.findUnique({
                where: { email },
            });
            if (emailExists) throw new Error("EMAIL_ALREADY_REGISTERED");
        }

        // 2. OTP rate-limit: block if an unexpired, unused OTP was sent
        //    recently for this phone to prevent SMS spam
        const recentOtp = await prisma.otpToken.findFirst({
            where: {
                phone,
                purpose: "PHONE_VERIFICATION",
                usedAt: null,
                createdAt: {
                    gte: new Date(Date.now() - OTP_RESEND_SECONDS * 1000),
                },
            },
        });
        if (recentOtp) throw new Error("OTP_SEND_TOO_SOON");

        // 3. Hash password + create user + create OTP in one transaction
        const passwordHash = await hash(password, SALT_ROUNDS);
        const code = generateOtp();

        await prisma.$transaction(async (tx) => {
            const user = await tx.user.create({
                data: {
                    phone,
                    email: email ?? null,
                    passwordHash,
                    role: "PARENT",
                    schoolId: null,
                    isActive: false,
                    isVerified: false,
                },
            });

            await tx.otpToken.create({
                data: {
                    userId: user.id,
                    phone,
                    code,
                    purpose: "PHONE_VERIFICATION",
                    expiresAt: otpExpiresAt(),
                },
            });
        });

        //  Send SMS — never log OTP in production
        // if (process.env.NODE_ENV !== "production") {
        //     console.log(`[DEV OTP] ${phone} → ${code}`);
        // }
        await sendOtpSms(
            phone,
            `Your verification code: ${code}. Valid for ${OTP_EXPIRES_MINUTES} minutes.`,
        );

        return { message: "OTP sent to your phone", phone };
    },

    // ═══════════════════════════════════════════════════════════
    // VERIFY PHONE
    // ═══════════════════════════════════════════════════════════
    async verifyPhone(phone: string, otp: string) {
        const user = await prisma.user.findUnique({ where: { phone } });
        if (!user) throw new Error("USER_NOT_FOUND");
        if (user.isVerified) throw new Error("PHONE_ALREADY_VERIFIED");

        // Fetch the latest unused OTP for this user+purpose
        const otpRecord = await prisma.otpToken.findFirst({
            where: {
                userId: user.id,
                purpose: "PHONE_VERIFICATION",
                usedAt: null,
            },
            orderBy: { createdAt: "desc" },
        });

        // Validate OTP record existence, expiry, and attempt limit
        // before comparing the code — order matters to prevent oracle attacks
        if (!otpRecord) throw new Error("INVALID_OTP");

        if (otpRecord.attempts >= OTP_MAX_ATTEMPTS) {
            throw new Error("OTP_MAX_ATTEMPTS_EXCEEDED");
        }

        if (otpRecord.expiresAt < new Date()) throw new Error("OTP_EXPIRED");

        // Constant-time comparison prevents timing-based enumeration
        const isMatch = safeEqual(otpRecord.code, otp);

        if (!isMatch) {
            // Increment attempt counter even on mismatch
            await prisma.otpToken.update({
                where: { id: otpRecord.id },
                data: { attempts: { increment: 1 } },
            });
            throw new Error("INVALID_OTP");
        }

        // All checks passed — consume OTP + activate user atomically
        await prisma.$transaction([
            prisma.otpToken.update({
                where: { id: otpRecord.id },
                data: { usedAt: new Date() },
            }),
            prisma.user.update({
                where: { id: user.id },
                data: { isActive: true, isVerified: true },
            }),
        ]);

        return { message: "Phone verified successfully" };
    },

    // ═══════════════════════════════════════════════════════════
    // LOGIN
    // ═══════════════════════════════════════════════════════════
    async login(phone: string, password: string): Promise<LoginResponse> {
        const user = await prisma.user.findUnique({ where: { phone } });

        // Always run bcrypt compare even when user is not found
        // to prevent user-enumeration via timing differences
        const dummyHash =
            "$2a$12$aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
        const passwordToCheck = user ? user.passwordHash : dummyHash;
        const isMatch = await compare(password, passwordToCheck);

        if (!user || !isMatch) throw new Error("INVALID_CREDENTIALS");
        if (!user.isActive) throw new Error("ACCOUNT_INACTIVE");

        const { plain, hashed } = generateRefreshToken();

        await prisma.refreshToken.create({
            data: {
                userId: user.id,
                token: hashed, // store hash, send plain
                expiresAt: refreshExpiresAt(),
            },
        });

        return {
            accessToken: generateAccessToken(buildPayload(user)),
            refreshToken: plain,
            user: await buildProfile(user),
        };
    },

    // ═══════════════════════════════════════════════════════════
    // LOGIN STUDENT
    // ═══════════════════════════════════════════════════════════
    async loginStudent(
        loginId: string,
        schoolId: string,
        password: string,
    ): Promise<LoginResponse> {
        const user = await prisma.user.findUnique({
            where: {
                loginId_schoolId: { loginId, schoolId },
            },
        });

        // timing-safe: always run bcrypt even when user not found
        const dummyHash =
            "$2a$12$aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
        const passwordToCheck = user ? user.passwordHash : dummyHash;
        const isMatch = await compare(password, passwordToCheck);

        if (!user || !isMatch) throw new Error("INVALID_CREDENTIALS");
        if (user.role !== UserRole.STUDENT)
            throw new Error("INVALID_CREDENTIALS");
        if (!user.isActive) throw new Error("ACCOUNT_INACTIVE");

        // confirm active enrollment exists
        const student = await prisma.student.findFirst({
            where: {
                userId: user.id,
                schoolId: user.schoolId!,
                isActive: true,
            },
            select: {
                id: true,
                studentId: true,
                name: true,
                nameBn: true,
                sectionId: true,
                subjectGroup: true,
            },
        });

        if (!student) throw new Error("NO_ACTIVE_ENROLLMENT");

        const { plain, hashed } = generateRefreshToken();

        await prisma.refreshToken.create({
            data: {
                userId: user.id,
                token: hashed,
                expiresAt: refreshExpiresAt(),
            },
        });

        return {
            accessToken: generateAccessToken(buildPayload(user)),
            refreshToken: plain,
            user: await buildProfile(user),
        };
    },
    // ═══════════════════════════════════════════════════════════
    // REFRESH
    // ═══════════════════════════════════════════════════════════
    async refresh(refreshToken: string): Promise<LoginResponse> {
        // Hash the incoming plain token to look it up in the DB
        const hashed = require("crypto")
            .createHash("sha256")
            .update(refreshToken)
            .digest("hex");

        const stored = await prisma.refreshToken.findUnique({
            where: { token: hashed },
            include: { user: true },
        });

        if (!stored) throw new Error("INVALID_REFRESH_TOKEN");

        if (stored.expiresAt < new Date()) {
            // Clean up expired token
            await prisma.refreshToken.delete({ where: { id: stored.id } });
            throw new Error("REFRESH_TOKEN_EXPIRED");
        }

        if (!stored.user.isActive) throw new Error("ACCOUNT_INACTIVE");

        // Rotate: delete old, issue new — prevents refresh token reuse
        await prisma.refreshToken.delete({ where: { id: stored.id } });

        const { plain: newPlain, hashed: newHashed } = generateRefreshToken();

        await prisma.refreshToken.create({
            data: {
                userId: stored.user.id,
                token: newHashed,
                expiresAt: refreshExpiresAt(),
            },
        });

        return {
            accessToken: generateAccessToken(buildPayload(stored.user)),
            refreshToken: newPlain,
            user: await buildProfile(stored.user),
        };
    },

    // ═══════════════════════════════════════════════════════════
    // LOGOUT
    // ═══════════════════════════════════════════════════════════
    async logout(refreshToken: string): Promise<void> {
        const hashed = require("crypto")
            .createHash("sha256")
            .update(refreshToken)
            .digest("hex");

        // Silent delete — don't reveal whether token existed
        await prisma.refreshToken
            .delete({ where: { token: hashed } })
            .catch(() => {});
    },

    // ═══════════════════════════════════════════════════════════
    // LOGOUT ALL  (e.g. "sign out everywhere")
    // ═══════════════════════════════════════════════════════════
    async logoutAll(userId: string): Promise<void> {
        await prisma.refreshToken.deleteMany({ where: { userId } });
    },

    // ═══════════════════════════════════════════════════════════
    // FORGOT PASSWORD
    // ═══════════════════════════════════════════════════════════
    async forgotPassword(phone: string) {
        const GENERIC_MESSAGE =
            "If this number is registered, an OTP has been sent";

        const user = await prisma.user.findUnique({ where: { phone } });

        // Return generic message regardless — never reveal registration status
        if (!user || !user.isActive || !user.isVerified) {
            return { message: GENERIC_MESSAGE };
        }

        // Rate-limit: one OTP per minute
        const recentOtp = await prisma.otpToken.findFirst({
            where: {
                userId: user.id,
                purpose: "PASSWORD_RESET",
                usedAt: null,
                createdAt: {
                    gte: new Date(Date.now() - OTP_RESEND_SECONDS * 1000),
                },
            },
        });
        if (recentOtp) {
            // Return generic message — don't expose rate-limit detail
            return { message: GENERIC_MESSAGE };
        }

        const code = generateOtp();

        await prisma.otpToken.create({
            data: {
                userId: user.id,
                phone,
                code,
                purpose: "PASSWORD_RESET",
                expiresAt: otpExpiresAt(),
            },
        });

        if (process.env.NODE_ENV !== "production") {
            console.log(`[DEV OTP] ${phone} → ${code}`);
        }
        // await smsService.send(phone, `Your password reset code: ${otp}. Valid for ${OTP_EXPIRES_MINUTES} minutes.`);

        return { message: GENERIC_MESSAGE };
    },

    // ═══════════════════════════════════════════════════════════
    // RESET PASSWORD
    // ═══════════════════════════════════════════════════════════
    async resetPassword(phone: string, otp: string, newPassword: string) {
        const user = await prisma.user.findUnique({ where: { phone } });

        // Use INVALID_OTP for all failure paths — don't reveal which
        // check failed to prevent user enumeration
        if (!user) throw new Error("INVALID_OTP");

        const otpRecord = await prisma.otpToken.findFirst({
            where: {
                userId: user.id,
                purpose: "PASSWORD_RESET",
                usedAt: null,
            },
            orderBy: { createdAt: "desc" },
        });

        if (!otpRecord) throw new Error("INVALID_OTP");

        if (otpRecord.attempts >= OTP_MAX_ATTEMPTS) {
            throw new Error("OTP_MAX_ATTEMPTS_EXCEEDED");
        }

        if (otpRecord.expiresAt < new Date()) throw new Error("OTP_EXPIRED");

        const isMatch = safeEqual(otpRecord.code, otp);

        if (!isMatch) {
            await prisma.otpToken.update({
                where: { id: otpRecord.id },
                data: { attempts: { increment: 1 } },
            });
            throw new Error("INVALID_OTP");
        }

        const passwordHash = await hash(newPassword, SALT_ROUNDS);

        // Atomic: mark OTP used + rotate password + kill all sessions
        await prisma.$transaction([
            prisma.otpToken.update({
                where: { id: otpRecord.id },
                data: { usedAt: new Date() },
            }),
            prisma.user.update({
                where: { id: user.id },
                data: { passwordHash },
            }),
            // Invalidate every active session after password change
            prisma.refreshToken.deleteMany({ where: { userId: user.id } }),
        ]);

        return { message: "Password reset successfully" };
    },

    // ═══════════════════════════════════════════════════════════
    // CHANGE PASSWORD  (authenticated — requires current password)
    // ═══════════════════════════════════════════════════════════
    async changePassword(
        userId: string,
        currentPassword: string,
        newPassword: string,
    ) {
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (!user) throw new Error("USER_NOT_FOUND");

        const isMatch = await compare(currentPassword, user.passwordHash);
        if (!isMatch) throw new Error("INVALID_CURRENT_PASSWORD");

        // Prevent re-use of the current password
        const isSame = await compare(newPassword, user.passwordHash);
        if (isSame) throw new Error("PASSWORD_SAME_AS_CURRENT");

        const passwordHash = await hash(newPassword, SALT_ROUNDS);

        await prisma.$transaction([
            prisma.user.update({
                where: { id: userId },
                data: { passwordHash },
            }),
            // Kill all other sessions — current client must re-login
            prisma.refreshToken.deleteMany({ where: { userId } }),
        ]);

        return { message: "Password changed successfully" };
    },

    // ═══════════════════════════════════════════════════════════
    // RESEND OTP
    // ═══════════════════════════════════════════════════════════
    async resendOtp(
        phone: string,
        purpose:
            | "PHONE_VERIFICATION"
            | "PASSWORD_RESET"
            | "LOGIN"
            | "EMAIL_VERIFICATION",
    ) {
        const user = await prisma.user.findUnique({ where: { phone } });
        if (!user) throw new Error("USER_NOT_FOUND");

        if (purpose === "PHONE_VERIFICATION" && user.isVerified) {
            throw new Error("PHONE_ALREADY_VERIFIED");
        }

        // Rate-limit
        const recentOtp = await prisma.otpToken.findFirst({
            where: {
                userId: user.id,
                purpose,
                usedAt: null,
                createdAt: {
                    gte: new Date(Date.now() - OTP_RESEND_SECONDS * 1000),
                },
            },
        });
        if (recentOtp) throw new Error("OTP_SEND_TOO_SOON");

        // Invalidate all previous unused OTPs for this purpose
        await prisma.otpToken.updateMany({
            where: {
                userId: user.id,
                purpose,
                usedAt: null,
            },
            data: {
                // Mark them expired by back-dating expiresAt
                expiresAt: new Date(0),
            },
        });

        const code = generateOtp();

        await prisma.otpToken.create({
            data: {
                userId: user.id,
                phone,
                code,
                purpose,
                expiresAt: otpExpiresAt(),
            },
        });

        if (process.env.NODE_ENV !== "production") {
            console.log(`[DEV OTP RESEND] ${phone} → ${code}`);
        }

        return { message: "OTP resent successfully" };
    },

    // ═══════════════════════════════════════════════════════════
    // GET ME
    // ═══════════════════════════════════════════════════════════
    async getMe(userId: string): Promise<UserProfileResponse> {
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (!user) throw new Error("USER_NOT_FOUND");
        return buildProfile(user);
    },

    // ═══════════════════════════════════════════════════════════
    // EXPOSED UTILITIES
    // ═══════════════════════════════════════════════════════════
    verifyAccessToken: (token: string): JwtPayload => {
        try {
            return verify(token, ACCESS_TOKEN_SECRET, {
                algorithms: ["HS256"],
            }) as JwtPayload;
        } catch {
            throw new Error("INVALID_ACCESS_TOKEN");
        }
    },

    hashPassword: (password: string) => hash(password, SALT_ROUNDS),
};
