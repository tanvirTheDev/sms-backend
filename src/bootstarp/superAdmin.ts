/** @format */

import { prisma } from "../lib/prisma";
import { UserRole } from "../generated/prisma/enums";
import { authService } from "../modules/auth/service";
import { hashPassword } from "../utils/token";

export async function bootstrapSuperAdmin(): Promise<void> {
    try {
        const phone = process.env.SUPER_ADMIN_PHONE;
        const password = process.env.SUPER_ADMIN_PASSWORD;
        const email = process.env.SUPER_ADMIN_EMAIL;

        if (!phone || !password) {
            console.warn(
                "[bootstrap] SUPER_ADMIN_PHONE or SUPER_ADMIN_PASSWORD not set — skipping.",
            );
            return;
        }

        // Check if super admin already exists
        const existing = await prisma.user.findFirst({
            where: { role: UserRole.SUPER_ADMIN },
            select: { id: true, phone: true },
        });

        if (existing) {
            console.log(
                `[bootstrap] Super admin already exists (${existing.phone}) — skipping.`,
            );
            return;
        }

        // Check phone conflict
        const phoneConflict = await prisma.user.findUnique({
            where: { phone },
            select: { phone: true },
        });

        if (phoneConflict) {
            throw new Error(
                `[bootstrap] Phone already in use (${phoneConflict.phone}). Fix SUPER_ADMIN_PHONE in .env and restart.`,
            );
        }

        // Check email conflict if provided
        if (email) {
            const emailConflict = await prisma.user.findUnique({
                where: { email },
                select: { email: true },
            });

            if (emailConflict) {
                throw new Error(
                    `[bootstrap] Email already in use (${emailConflict.email}). Fix SUPER_ADMIN_EMAIL in .env and restart.`,
                );
            }
        }

        const passwordHash = await hashPassword(password);

        const admin = await prisma.user.create({
            data: {
                phone,
                email: email ?? null,
                passwordHash,
                role: UserRole.SUPER_ADMIN,
                isVerified: true,
                schoolId: null, // SUPER_ADMIN is not tied to any school
                isActive: true,
            },
            select: {
                id: true,
                phone: true,
                email: true,
                role: true,
                isVerified: true,
                isActive: true,
            },
        });

        console.log(
            `[bootstrap] ✅ Super admin created — phone: ${admin.phone}${admin.email ? `, email: ${admin.email}` : ""}`,
        );
    } catch (error) {
        console.error("[bootstrap] Failed to create super admin:", error);
        process.exit(1); // Fatal — app should not start without super admin setup
    }
}
