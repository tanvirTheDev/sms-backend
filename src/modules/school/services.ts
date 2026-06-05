/** @format */

import { AttendanceStatus, PaymentStatus } from "../../generated/prisma/enums";
import { prisma } from "../../lib/prisma";
import {
    CreateSchoolBody,
    UpdateSchoolBody,
    CreateCampusBody,
    UpdateCampusBody,
    CreateWingBody,
    UpdateWingBody,
    ListSchoolsQuery,
    SchoolDashboardStats,
} from "./types";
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
        // Check slug uniqueness
        const existing = await prisma.school.findUnique({
            where: { slug: body.slug },
        });
        if (existing) throw new Error("SLUG_CONFLICT");

        // Check EIIN uniqueness if provided
        if (body.eiin) {
            const eiinExists = await prisma.school.findUnique({
                where: { eiin: body.eiin },
            });
            if (eiinExists) throw new Error("EIIN_CONFLICT");
        }

        // Check BANBEIS code uniqueness if provided
        if (body.banbisCode) {
            const banbisExists = await prisma.school.findUnique({
                where: { banbisCode: body.banbisCode },
            });
            if (banbisExists) throw new Error("BANBIS_CODE_CONFLICT");
        }

        return prisma.school.create({ data: body });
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
};

// ─── Campus Service ────────────────────────────────────────────

export const campusService = {
    async list(schoolId: string) {
        return prisma.campus.findMany({
            where: { schoolId },
            orderBy: [{ isMain: "desc" }, { createdAt: "asc" }],
        });
    },

    async create(schoolId: string, body: CreateCampusBody) {
        const existing = await prisma.campus.findUnique({
            where: { schoolId_name: { schoolId, name: body.name } },
        });
        if (existing) throw new Error("CAMPUS_NAME_CONFLICT");

        return prisma.campus.create({
            data: { schoolId, ...body },
        });
    },

    async update(schoolId: string, campusId: string, body: UpdateCampusBody) {
        const campus = await prisma.campus.findFirst({
            where: { id: campusId, schoolId },
        });
        if (!campus) throw new Error("CAMPUS_NOT_FOUND");

        if (body.name && body.name !== campus.name) {
            const existing = await prisma.campus.findUnique({
                where: { schoolId_name: { schoolId, name: body.name } },
            });
            if (existing) throw new Error("CAMPUS_NAME_CONFLICT");
        }

        return prisma.campus.update({ where: { id: campusId }, data: body });
    },

    async delete(schoolId: string, campusId: string) {
        const campus = await prisma.campus.findFirst({
            where: { id: campusId, schoolId },
        });
        if (!campus) throw new Error("CAMPUS_NOT_FOUND");

        // Check if campus has wings
        const wingCount = await prisma.schoolWing.count({
            where: { campusId },
        });
        if (wingCount > 0) throw new Error("CAMPUS_HAS_WINGS");

        return prisma.campus.delete({ where: { id: campusId } });
    },
};

// ─── Wing Service ──────────────────────────────────────────────

export const wingService = {
    async list(schoolId: string) {
        return prisma.schoolWing.findMany({
            where: { schoolId },
            include: { campus: { select: { id: true, name: true } } },
            orderBy: { createdAt: "asc" },
        });
    },

    async create(schoolId: string, body: CreateWingBody) {
        // Validate campus belongs to school
        if (body.campusId) {
            const campus = await prisma.campus.findFirst({
                where: { id: body.campusId, schoolId },
            });
            if (!campus) throw new Error("CAMPUS_NOT_FOUND");
        }

        const existing = await prisma.schoolWing.findUnique({
            where: {
                schoolId_wing_campusId_shift: {
                    schoolId,
                    wing: body.wing,
                    campusId: body.campusId ?? null,
                    shift: body.shift ?? null,
                },
            },
        });
        if (existing) throw new Error("WING_CONFLICT");

        return prisma.schoolWing.create({
            data: { schoolId, ...body },
        });
    },

    async update(schoolId: string, wingId: string, body: UpdateWingBody) {
        const wing = await prisma.schoolWing.findFirst({
            where: { id: wingId, schoolId },
        });
        if (!wing) throw new Error("WING_NOT_FOUND");

        return prisma.schoolWing.update({ where: { id: wingId }, data: body });
    },
};
