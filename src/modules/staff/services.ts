/** @format */
import { prisma } from "../../lib/prisma";
import bcrypt from "bcrypt";
import {
    CreateStaffInput,
    UpdateStaffInput,
    ListStaffQuery,
    CreateServiceBookEntryInput,
    UpdateServiceBookEntryInput,
    BulkStaffAttendanceInput,
    ListStaffAttendanceQuery,
    CreateLeaveApplicationInput,
    ReviewLeaveInput,
    ListLeaveQuery,
    CreateSalaryRecordInput,
    UpdateSalaryRecordInput,
    ListSalaryQuery,
} from "./types";
import { Prisma } from "../../generated/prisma/client";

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

        const passwordHash = await bcrypt.hash(password, 10);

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

// ══════════════════════════════════════════════════════════════
// SERVICE BOOK SERVICE
// ══════════════════════════════════════════════════════════════

export const serviceBookService = {
    async list(schoolId: string, staffId: string) {
        const staff = await prisma.staff.findFirst({
            where: { id: staffId, schoolId },
        });
        if (!staff) throw new Error("STAFF_NOT_FOUND");

        return prisma.serviceBookEntry.findMany({
            where: { staffId },
            orderBy: { date: "desc" },
        });
    },

    async create(
        schoolId: string,
        staffId: string,
        input: CreateServiceBookEntryInput,
    ) {
        const staff = await prisma.staff.findFirst({
            where: { id: staffId, schoolId },
        });
        if (!staff) throw new Error("STAFF_NOT_FOUND");

        return prisma.serviceBookEntry.create({
            data: { staffId, ...input },
        });
    },

    async update(
        schoolId: string,
        staffId: string,
        entryId: string,
        input: UpdateServiceBookEntryInput,
    ) {
        const staff = await prisma.staff.findFirst({
            where: { id: staffId, schoolId },
        });
        if (!staff) throw new Error("STAFF_NOT_FOUND");

        const entry = await prisma.serviceBookEntry.findFirst({
            where: { id: entryId, staffId },
        });
        if (!entry) throw new Error("SERVICE_BOOK_ENTRY_NOT_FOUND");

        return prisma.serviceBookEntry.update({
            where: { id: entryId },
            data: input,
        });
    },

    async delete(schoolId: string, staffId: string, entryId: string) {
        const staff = await prisma.staff.findFirst({
            where: { id: staffId, schoolId },
        });
        if (!staff) throw new Error("STAFF_NOT_FOUND");

        const entry = await prisma.serviceBookEntry.findFirst({
            where: { id: entryId, staffId },
        });
        if (!entry) throw new Error("SERVICE_BOOK_ENTRY_NOT_FOUND");

        await prisma.serviceBookEntry.delete({ where: { id: entryId } });
    },
};

// ══════════════════════════════════════════════════════════════
// STAFF ATTENDANCE SERVICE
// ══════════════════════════════════════════════════════════════

export const staffAttendanceService = {
    async list(schoolId: string, query: ListStaffAttendanceQuery) {
        const { date, month, year, staffId } = query;

        const where: Prisma.StaffAttendanceWhereInput = {
            staff: { schoolId },
        };

        if (staffId) where.staffId = staffId;

        if (date) {
            where.date = new Date(date);
        } else if (month && year) {
            where.date = {
                gte: new Date(year, month - 1, 1),
                lt: new Date(year, month, 1),
            };
        } else if (year) {
            where.date = {
                gte: new Date(year, 0, 1),
                lt: new Date(year + 1, 0, 1),
            };
        }

        return prisma.staffAttendance.findMany({
            where,
            select: {
                id: true,
                staffId: true,
                date: true,
                status: true,
                note: true,
            },
            orderBy: { date: "desc" },
        });
    },

    async bulkCreate(schoolId: string, input: BulkStaffAttendanceInput) {
        const { date, records } = input;

        // Verify all staffIds belong to this school
        const staffIds = records.map((r) => r.staffId);
        const validStaff = await prisma.staff.findMany({
            where: { id: { in: staffIds }, schoolId },
            select: { id: true },
        });

        const validIds = new Set(validStaff.map((s) => s.id));
        const invalidIds = staffIds.filter((id) => !validIds.has(id));
        if (invalidIds.length > 0) {
            throw new Error(`STAFF_NOT_FOUND: ${invalidIds.join(", ")}`);
        }

        const attendanceDate = new Date(date);

        await prisma.$transaction(
            records.map((r) =>
                prisma.staffAttendance.upsert({
                    where: {
                        staffId_date: {
                            staffId: r.staffId,
                            date: attendanceDate,
                        },
                    },
                    update: { status: r.status, note: r.note },
                    create: {
                        staffId: r.staffId,
                        date: attendanceDate,
                        status: r.status,
                        note: r.note,
                    },
                }),
            ),
        );
    },
};

// ══════════════════════════════════════════════════════════════
// LEAVE SERVICE
// ══════════════════════════════════════════════════════════════

export const leaveService = {
    async list(schoolId: string, staffId: string, query: ListLeaveQuery) {
        const staff = await prisma.staff.findFirst({
            where: { id: staffId, schoolId },
        });
        if (!staff) throw new Error("STAFF_NOT_FOUND");

        const where: Prisma.LeaveApplicationWhereInput = { staffId };
        if (query.status) where.status = query.status;
        if (query.year) where.year = query.year;

        return prisma.leaveApplication.findMany({
            where,
            orderBy: { createdAt: "desc" },
        });
    },

    async create(
        schoolId: string,
        staffId: string,
        input: CreateLeaveApplicationInput,
    ) {
        const staff = await prisma.staff.findFirst({
            where: { id: staffId, schoolId },
        });
        if (!staff) throw new Error("STAFF_NOT_FOUND");

        return prisma.leaveApplication.create({
            data: {
                staffId,
                type: input.type,
                fromDate: new Date(input.fromDate),
                toDate: new Date(input.toDate),
                days: input.days,
                year: input.year,
                reason: input.reason,
                status: "PENDING",
            },
        });
    },

    async review(
        schoolId: string,
        staffId: string,
        leaveId: string,
        reviewerId: string,
        input: ReviewLeaveInput,
    ) {
        const staff = await prisma.staff.findFirst({
            where: { id: staffId, schoolId },
        });
        if (!staff) throw new Error("STAFF_NOT_FOUND");

        const leave = await prisma.leaveApplication.findFirst({
            where: { id: leaveId, staffId },
        });
        if (!leave) throw new Error("LEAVE_NOT_FOUND");
        if (leave.status !== "PENDING")
            throw new Error("LEAVE_ALREADY_REVIEWED");

        return prisma.leaveApplication.update({
            where: { id: leaveId },
            data: {
                status: input.status,
                reviewNote: input.reviewNote,
                reviewedBy: reviewerId,
                reviewedAt: new Date(),
            },
        });
    },
};

// ══════════════════════════════════════════════════════════════
// SALARY SERVICE
// ══════════════════════════════════════════════════════════════

export const salaryService = {
    async list(schoolId: string, query: ListSalaryQuery) {
        const { staffId, month, year, isPaid } = query;

        const where: Prisma.SalaryRecordWhereInput = {
            staff: { schoolId },
        };

        if (staffId) where.staffId = staffId;
        if (month !== undefined) where.month = month;
        if (year !== undefined) where.year = year;
        if (isPaid !== undefined) where.isPaid = isPaid;

        return prisma.salaryRecord.findMany({
            where,
            select: {
                id: true,
                staffId: true,
                month: true,
                year: true,
                isMPOEligible: true,
                mpoAmount: true,
                schoolAmount: true,
                bonus: true,
                deduction: true,
                netAmount: true,
                isPaid: true,
                paidAt: true,
                paymentMethod: true,
                note: true,
            },
            orderBy: [{ year: "desc" }, { month: "desc" }],
        });
    },

    async create(schoolId: string, input: CreateSalaryRecordInput) {
        // Verify staff belongs to school
        const staff = await prisma.staff.findFirst({
            where: { id: input.staffId, schoolId },
        });
        if (!staff) throw new Error("STAFF_NOT_FOUND");

        // Verify academic year
        const academicYear = await prisma.academicYear.findFirst({
            where: { id: input.academicYearId, schoolId },
        });
        if (!academicYear) throw new Error("ACADEMIC_YEAR_NOT_FOUND");

        const existing = await prisma.salaryRecord.findUnique({
            where: {
                staffId_month_year: {
                    staffId: input.staffId,
                    month: input.month,
                    year: input.year,
                },
            },
        });
        if (existing) throw new Error("SALARY_RECORD_CONFLICT");

        return prisma.salaryRecord.create({
            data: {
                ...input,
                mpoAmount: input.mpoAmount ?? 0,
                schoolAmount: input.schoolAmount ?? 0,
                bonus: input.bonus ?? 0,
                deduction: input.deduction ?? 0,
                isPaid: input.isPaid ?? false,
                paidAt: input.isPaid ? new Date() : undefined,
            },
        });
    },

    async update(schoolId: string, id: string, input: UpdateSalaryRecordInput) {
        const record = await prisma.salaryRecord.findFirst({
            where: { id, staff: { schoolId } },
        });
        if (!record) throw new Error("SALARY_RECORD_NOT_FOUND");

        const data: Prisma.SalaryRecordUpdateInput = { ...input };

        // If marking as paid now and paidAt not set, stamp it
        if (input.isPaid && !record.isPaid) {
            data.paidAt = new Date();
        }

        return prisma.salaryRecord.update({ where: { id }, data });
    },

    async getSalarySlip(schoolId: string, id: string) {
        const record = await prisma.salaryRecord.findFirst({
            where: { id, staff: { schoolId } },
            include: {
                staff: {
                    select: {
                        id: true,
                        name: true,
                        nameBn: true,
                        designation: true,
                        employeeId: true,
                        mpoStatus: true,
                        mpoIndex: true,
                        phone: true,
                    },
                },
                academicYear: { select: { id: true, name: true, year: true } },
            },
        });

        if (!record) throw new Error("SALARY_RECORD_NOT_FOUND");

        // In production this would generate a PDF; return structured data for now
        return {
            record,
            slipGeneratedAt: new Date(),
        };
    },
};
