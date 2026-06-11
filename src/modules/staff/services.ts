/** @format */
import { prisma } from "../../lib/prisma";
import { CreateStaffInput, UpdateStaffInput, ListStaffQuery } from "./types";
import { Prisma } from "../../generated/prisma/client";
import { hashPassword } from "../../utils/token";

// ─── Shared staff select ─────────────────────────────────────────

const staffSelect = {
    id: true,
    schoolId: true,
    userId: true,
    employeeId: true,
    name: true,
    nameBn: true,
    phone: true,
    email: true,
    gender: true,
    designation: true,
    role: true,
    mpoStatus: true,
    joiningDate: true,
    isActive: true,
    createdAt: true,
} as const;

// ══════════════════════════════════════════════════════════════
// STAFF SERVICE
// ══════════════════════════════════════════════════════════════

export const staffService = {
    async list(schoolId: string, query: ListStaffQuery) {
        const { page = 1, limit = 20, search, role, isActive } = query;
        const skip = (page - 1) * limit;

        const where: Prisma.StaffWhereInput = { schoolId };

        if (isActive !== undefined) where.isActive = isActive;
        if (role) where.role = role;
        if (search) {
            where.OR = [
                { name: { contains: search, mode: "insensitive" } },
                { nameBn: { contains: search, mode: "insensitive" } },
                { phone: { contains: search } },
                { employeeId: { contains: search, mode: "insensitive" } },
                { designation: { contains: search, mode: "insensitive" } },
            ];
        }

        const [staff, total] = await Promise.all([
            prisma.staff.findMany({
                where,
                skip,
                take: limit,
                select: staffSelect,
                orderBy: { createdAt: "desc" },
            }),
            prisma.staff.count({ where }),
        ]);

        return {
            data: staff,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    },

    async getById(schoolId: string, id: string) {
        const staff = await prisma.staff.findFirst({
            where: { id, schoolId },
            include: {
                classSubjects: {
                    include: {
                        subject: {
                            select: { id: true, name: true, nameBn: true },
                        },
                        class: { select: { id: true, name: true } },
                    },
                },
                serviceBookEntries: {
                    orderBy: { date: "desc" },
                    take: 5,
                },
            },
        });

        if (!staff) throw new Error("STAFF_NOT_FOUND");
        return staff;
    },

    async create(schoolId: string, input: CreateStaffInput) {
        const { password, phone, email, ...rest } = input;

        // Phone uniqueness across the platform (User.phone is globally unique)
        const existingUser = await prisma.user.findUnique({ where: { phone } });
        if (existingUser) throw new Error("PHONE_CONFLICT");

        if (email) {
            const existingEmail = await prisma.user.findUnique({
                where: { email },
            });
            if (existingEmail) throw new Error("EMAIL_CONFLICT");
        }

        if (rest.employeeId) {
            const existingEmp = await prisma.staff.findFirst({
                where: { schoolId, employeeId: rest.employeeId },
            });
            if (existingEmp) throw new Error("EMPLOYEE_ID_CONFLICT");
        }

        const passwordHash = await hashPassword(password);

        // Map StaffRole → UserRole
        const userRoleMap: Record<string, any> = {
            PRINCIPAL: "PRINCIPAL",
            HEADMASTER: "PRINCIPAL",
            VICE_PRINCIPAL: "PRINCIPAL",
            ASSISTANT_HEADMASTER: "PRINCIPAL",
            SENIOR_TEACHER: "TEACHER",
            TEACHER: "TEACHER",
            ASSISTANT_TEACHER: "TEACHER",
            LECTURER: "TEACHER",
            DEMONSTRATOR: "TEACHER",
            LIBRARIAN: "LIBRARIAN",
            LAB_ASSISTANT: "OFFICE_STAFF",
            COMPUTER_OPERATOR: "OFFICE_STAFF",
            ACCOUNTANT: "ACCOUNTANT",
            OFFICE_ASSISTANT: "OFFICE_STAFF",
            PEON: "OFFICE_STAFF",
            GUARD: "OFFICE_STAFF",
        };

        const staff = await prisma.$transaction(async (tx) => {
            const user = await tx.user.create({
                data: {
                    schoolId,
                    phone,
                    email,
                    passwordHash,
                    role: userRoleMap[rest.role] ?? "OFFICE_STAFF",
                },
            });

            return tx.staff.create({
                data: {
                    schoolId,
                    userId: user.id,
                    phone,
                    email,
                    ...rest,
                },
                select: staffSelect,
            });
        });

        return staff;
    },

    async update(schoolId: string, id: string, input: UpdateStaffInput) {
        const staff = await prisma.staff.findFirst({ where: { id, schoolId } });
        if (!staff) throw new Error("STAFF_NOT_FOUND");

        // If phone is being changed, check uniqueness
        if (input.phone && input.phone !== staff.phone) {
            const existing = await prisma.user.findUnique({
                where: { phone: input.phone },
            });
            if (existing) throw new Error("PHONE_CONFLICT");
        }

        if (input.employeeId && input.employeeId !== staff.employeeId) {
            const existing = await prisma.staff.findFirst({
                where: { schoolId, employeeId: input.employeeId },
            });
            if (existing) throw new Error("EMPLOYEE_ID_CONFLICT");
        }

        const { phone, email, ...staffFields } = input;

        return prisma.$transaction(async (tx) => {
            if (phone || email) {
                await tx.user.update({
                    where: { id: staff.userId },
                    data: { ...(phone && { phone }), ...(email && { email }) },
                });
            }

            return tx.staff.update({
                where: { id },
                data: {
                    ...(phone && { phone }),
                    ...(email && { email }),
                    ...staffFields,
                },
                select: staffSelect,
            });
        });
    },

    async deactivate(schoolId: string, id: string) {
        const staff = await prisma.staff.findFirst({ where: { id, schoolId } });
        if (!staff) throw new Error("STAFF_NOT_FOUND");
        if (!staff.isActive) throw new Error("STAFF_ALREADY_INACTIVE");

        await prisma.$transaction([
            prisma.staff.update({ where: { id }, data: { isActive: false } }),
            prisma.user.update({
                where: { id: staff.userId },
                data: { isActive: false },
            }),
        ]);
    },
};
