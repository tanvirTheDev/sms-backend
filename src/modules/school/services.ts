/** @format */

import { AttendanceStatus, PaymentStatus } from "../../generated/prisma/enums";
import { prisma } from "../../lib/prisma";
import crypto from "crypto";
import { hashPassword } from "../../utils/token";
import uploadToCloudinary from "../../utils/uploadToCloudinary";
import {
    CreateSchoolBody,
    UpdateSchoolBody,
    ListSchoolsQuery,
    SchoolDashboardStats,
    ListSchoolSearchQuery,
    SchoolLogoUploadResult,
} from "./types";
import { Prisma } from "../../generated/prisma/client";
// import { AttendanceStatus, PaymentStatus } from "../../generated/prisma";

// ─── School ────────────────────────────────────────────────────

export const schoolService = {
    async list(query: ListSchoolsQuery) {
        const page = query.page ?? 1;
        const limit = query.limit ?? 20;
        const skip = (page - 1) * limit;

        const where: any = {};

        if (query.search) {
            where.OR = [
                { name: { contains: query.search, mode: "insensitive" } },
                { nameBn: { contains: query.search, mode: "insensitive" } },
                { eiin: { contains: query.search, mode: "insensitive" } },
                { banbisCode: { contains: query.search, mode: "insensitive" } },
            ];
        }

        if (query.isActive !== undefined) {
            where.isActive = query.isActive;
        }

        const [data, total] = await Promise.all([
            prisma.school.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: "desc" },
                select: {
                    id: true,
                    name: true,
                    nameBn: true,
                    slug: true,
                    eiin: true,
                    banbisCode: true,
                    managementType: true,
                    institutionType: true,
                    level: true,
                    medium: true,
                    gender: true,
                    boardAffiliation: true,
                    phone: true,
                    email: true,
                    address: true,
                    division: true,
                    district: true,
                    upazila: true,
                    unionParishad: true,
                    locationType: true,
                    logoUrl: true,
                    isActive: true,
                    createdAt: true,
                },
            }),
            prisma.school.count({ where }),
        ]);

        return {
            data,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    },

    async getById(id: string) {
        const school = await prisma.school.findUnique({
            where: { id },
            include: {
                campuses: true,
                wings: true,
                subscription: {
                    select: {
                        plan: true,
                        status: true,
                        endDate: true,
                        smsQuota: true,
                        smsUsed: true,
                    },
                },
            },
        });

        if (!school) throw new Error("SCHOOL_NOT_FOUND");
        return school;
    },

    async create(body: CreateSchoolBody) {
        const existing = await prisma.school.findUnique({
            where: { slug: body.slug },
        });
        if (existing) throw new Error("SLUG_CONFLICT");

        if (body.eiin) {
            const eiinExists = await prisma.school.findUnique({
                where: { eiin: body.eiin },
            });
            if (eiinExists) throw new Error("EIIN_CONFLICT");
        }

        if (body.banbisCode) {
            const banbisExists = await prisma.school.findUnique({
                where: { banbisCode: body.banbisCode },
            });
            if (banbisExists) throw new Error("BANBIS_CODE_CONFLICT");
        }

        const phoneExists = await prisma.user.findUnique({
            where: { phone: body.phone },
        });
        if (phoneExists) throw new Error("PHONE_CONFLICT");

        const tempPassword = crypto.randomBytes(8).toString("hex"); // e.g. "a3f9c2b1e8d47f6a"
        const passwordHash = await hashPassword(tempPassword);

        const school = await prisma.$transaction(async (tx) => {
            const school = await tx.school.create({ data: body });

            await tx.user.create({
                data: {
                    schoolId: school.id,
                    phone: body.phone,
                    passwordHash,
                    role: "SCHOOL_ADMIN",
                    isActive: true,
                    isVerified: true,
                },
            });

            return school;
        });
        return {
            school,
            adminCredentials: {
                phone: body.phone,
                tempPassword,
            },
        };
    },

    async update(id: string, body: UpdateSchoolBody) {
        const school = await prisma.school.findUnique({ where: { id } });
        if (!school) throw new Error("SCHOOL_NOT_FOUND");

        if (body.slug && body.slug !== school.slug) {
            const existing = await prisma.school.findUnique({
                where: { slug: body.slug },
            });
            if (existing) throw new Error("SLUG_CONFLICT");
        }

        if (body.eiin && body.eiin !== school.eiin) {
            const existing = await prisma.school.findUnique({
                where: { eiin: body.eiin },
            });
            if (existing) throw new Error("EIIN_CONFLICT");
        }

        if (body.banbisCode && body.banbisCode !== school.banbisCode) {
            const existing = await prisma.school.findUnique({
                where: { banbisCode: body.banbisCode },
            });
            if (existing) throw new Error("BANBIS_CODE_CONFLICT");
        }

        return prisma.school.update({ where: { id }, data: body });
    },

    async deactivate(id: string) {
        const school = await prisma.school.findUnique({ where: { id } });
        if (!school) throw new Error("SCHOOL_NOT_FOUND");

        return prisma.school.update({
            where: { id },
            data: { isActive: false },
        });
    },

    // ─── Logo ───────────────────────────────────────────────────

    async uploadLogo(
        id: string,
        file: Express.Multer.File,
    ): Promise<SchoolLogoUploadResult> {
        const school = await prisma.school.findUnique({ where: { id } });
        if (!school) throw new Error("SCHOOL_NOT_FOUND");

        const { url } = await uploadToCloudinary(
            file.buffer,
            file.originalname,
            `schools/${id}/logo`,
        );

        await prisma.school.update({
            where: { id },
            data: { logoUrl: url },
        });

        return { logoUrl: url };
    },

    // ─── Dashboard ──────────────────────────────────────────────

    async getDashboard(schoolId: string): Promise<SchoolDashboardStats> {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const [
            totalStudents,
            totalStaff,
            studentAttendance,
            feeDue,
            upcomingExams,
            activeNotices,
        ] = await Promise.all([
            // Total active students
            prisma.student.count({
                where: { schoolId, isActive: true },
            }),

            // Total active staff
            prisma.staff.count({
                where: { schoolId, isActive: true },
            }),

            // Today's student attendance
            prisma.studentAttendance.groupBy({
                by: ["status"],
                where: { student: { schoolId }, date: today },
                _count: { status: true },
            }),

            // Total unpaid / partial fee amount
            prisma.feeCollection.aggregate({
                where: {
                    schoolId,
                    status: {
                        in: [PaymentStatus.UNPAID, PaymentStatus.PARTIAL],
                    },
                },
                _sum: { amount: true },
            }),

            // Upcoming exams — next 7 days
            prisma.examSchedule.findMany({
                where: {
                    schoolId,
                    startDate: {
                        gte: today,
                        lte: new Date(
                            today.getTime() + 7 * 24 * 60 * 60 * 1000,
                        ),
                    },
                    isPublished: true,
                },
                select: {
                    id: true,
                    name: true,
                    startDate: true,
                    examType: true,
                },
                orderBy: { startDate: "asc" },
                take: 5,
            }),

            // Active published notices
            prisma.notice.count({
                where: { schoolId, isPublished: true },
            }),
        ]);

        // Calculate attendance counts
        const presentCount =
            studentAttendance.find((a) => a.status === AttendanceStatus.PRESENT)
                ?._count.status ?? 0;
        const absentCount =
            studentAttendance.find((a) => a.status === AttendanceStatus.ABSENT)
                ?._count.status ?? 0;
        const lateCount =
            studentAttendance.find((a) => a.status === AttendanceStatus.LATE)
                ?._count.status ?? 0;

        const totalMarked = presentCount + absentCount + lateCount;
        const attendancePercentage =
            totalMarked > 0
                ? Math.round(((presentCount + lateCount) / totalMarked) * 100)
                : 0;

        return {
            totalStudents,
            totalStaff,
            todayStudentAttendance: {
                present: presentCount,
                absent: absentCount,
                late: lateCount,
                percentage: attendancePercentage,
            },
            totalFeeDue: Number(feeDue._sum.amount ?? 0),
            upcomingExams,
            activeNotices,
        };
    },

    async search(query: ListSchoolSearchQuery) {
        const { q, district, page = 1, limit = 20 } = query;
        const skip = (page - 1) * limit;

        // Require at least a query or district — never allow listing
        // every school in the country with an empty search
        if (!q && !district) {
            return {
                data: [],
                meta: { total: 0, page, limit, totalPages: 0 },
            };
        }

        const where: Prisma.SchoolWhereInput = {
            isActive: true, // never surface deactivated schools in public search
        };

        if (q) {
            where.OR = [
                { name: { contains: q, mode: "insensitive" } },
                { nameBn: { contains: q, mode: "insensitive" } },
            ];
        }

        if (district) {
            where.district = { contains: district, mode: "insensitive" };
        }

        const [schools, total] = await Promise.all([
            prisma.school.findMany({
                where,
                skip,
                take: limit,
                select: {
                    id: true,
                    name: true,
                    nameBn: true,
                    district: true,
                    logoUrl: true,
                },
                orderBy: { name: "asc" },
            }),
            prisma.school.count({ where }),
        ]);

        return {
            data: schools,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    },
};
