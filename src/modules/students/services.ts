/** @format */

import bcrypt from "bcrypt";
import {
    CreateStudentInput,
    UpdateStudentInput,
    DropStudentInput,
    ListStudentsQuery,
    CreateGuardianInput,
    UpdateGuardianInput,
    BulkStudentAttendanceInput,
    BulkPromotionInput,
    UpdateGroupInput,
    TransferCertificateInput,
    UpdateTransferStatusInput,
} from "./types";
import { prisma } from "../../lib/prisma";
// ══════════════════════════════════════════════════════════════
// STUDENT SERVICE
// ══════════════════════════════════════════════════════════════

export const studentService = {
    async list(schoolId: string, query: ListStudentsQuery) {
        const {
            page = 1,
            limit = 20,
            search,
            sectionId,
            classId,
            subjectGroup,
            isActive,
        } = query;
        const skip = (page - 1) * limit;

        const where: any = { schoolId };

        if (isActive !== undefined) where.isActive = isActive;
        if (sectionId) where.sectionId = sectionId;
        if (subjectGroup) where.subjectGroup = subjectGroup;
        if (search) {
            where.OR = [
                { name: { contains: search, mode: "insensitive" } },
                { nameBn: { contains: search, mode: "insensitive" } },
                { studentId: { contains: search, mode: "insensitive" } },
            ];
        }
        if (classId) {
            where.section = { classId };
        }

        const [students, total] = await Promise.all([
            prisma.student.findMany({
                where,
                skip,
                take: limit,
                select: {
                    id: true,
                    schoolId: true,
                    studentId: true,
                    name: true,
                    nameBn: true,
                    gender: true,
                    sectionId: true,
                    subjectGroup: true,
                    isActive: true,
                    createdAt: true,
                    section: {
                        select: {
                            name: true,
                            class: { select: { name: true } },
                        },
                    },
                },
                orderBy: { createdAt: "desc" },
            }),
            prisma.student.count({ where }),
        ]);

        return {
            data: students,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    },

    async getById(schoolId: string, id: string) {
        const student = await prisma.student.findFirst({
            where: { id, schoolId },
            include: {
                section: {
                    include: {
                        class: {
                            select: {
                                id: true,
                                name: true,
                                schoolWingId: true,
                                academicYearId: true,
                            },
                        },
                    },
                },
                guardians: true,
                idCard: true,
                transportAssignment: {
                    include: {
                        route: { select: { id: true, name: true, fare: true } },
                    },
                },
            },
        });

        if (!student) throw new Error("STUDENT_NOT_FOUND");
        return student;
    },

    async create(schoolId: string, input: CreateStudentInput) {
        const { password, ...rest } = input;

        // Verify section belongs to school
        const section = await prisma.section.findFirst({
            where: {
                id: rest.sectionId,
                class: { schoolWing: { schoolId } },
            },
        });
        if (!section) throw new Error("SECTION_NOT_FOUND");

        // Generate studentId if not provided
        const studentId =
            rest.studentId ?? `STU-${Date.now().toString(36).toUpperCase()}`;

        // Check uniqueness
        const existing = await prisma.student.findUnique({
            where: { schoolId_studentId: { schoolId, studentId } },
        });
        if (existing) throw new Error("STUDENT_ID_CONFLICT");

        const passwordHash = await bcrypt.hash(password, 10);

        // Auto-detect phone number from guardian later; use a placeholder for now
        const student = await prisma.$transaction(async (tx) => {
            const user = await tx.user.create({
                data: {
                    schoolId,
                    phone: `TEMP-${Date.now()}`, // should be replaced with actual phone
                    passwordHash,
                    role: "STUDENT",
                },
            });

            return tx.student.create({
                data: {
                    schoolId,
                    userId: user.id,
                    studentId,
                    ...rest,
                },
                select: {
                    id: true,
                    schoolId: true,
                    studentId: true,
                    name: true,
                    nameBn: true,
                    gender: true,
                    sectionId: true,
                    subjectGroup: true,
                    isActive: true,
                    createdAt: true,
                },
            });
        });

        return student;
    },

    async update(schoolId: string, id: string, input: UpdateStudentInput) {
        const student = await prisma.student.findFirst({
            where: { id, schoolId },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        if (input.sectionId && input.sectionId !== student.sectionId) {
            const section = await prisma.section.findFirst({
                where: {
                    id: input.sectionId,
                    class: { schoolWing: { schoolId } },
                },
            });
            if (!section) throw new Error("SECTION_NOT_FOUND");
        }

        return prisma.student.update({
            where: { id },
            data: input,
            select: {
                id: true,
                schoolId: true,
                studentId: true,
                name: true,
                nameBn: true,
                gender: true,
                sectionId: true,
                subjectGroup: true,
                isActive: true,
                createdAt: true,
            },
        });
    },

    async drop(schoolId: string, id: string, input: DropStudentInput) {
        const student = await prisma.student.findFirst({
            where: { id, schoolId },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");
        if (!student.isActive) throw new Error("STUDENT_ALREADY_DROPPED");

        await prisma.student.update({
            where: { id },
            data: {
                isActive: false,
                droppedAt: new Date(),
                dropReason: input.dropReason,
            },
        });
    },

    async generateIdCard(schoolId: string, id: string) {
        const student = await prisma.student.findFirst({
            where: { id, schoolId },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        // In production this would call a PDF generation service
        const cardUrl = `/cards/${id}-${Date.now()}.pdf`;

        const idCard = await prisma.studentIdCard.upsert({
            where: { studentId: id },
            update: {
                issuedAt: new Date(),
                cardUrl,
                expiresAt: new Date(
                    new Date().setFullYear(new Date().getFullYear() + 1),
                ),
            },
            create: {
                studentId: id,
                cardUrl,
                expiresAt: new Date(
                    new Date().setFullYear(new Date().getFullYear() + 1),
                ),
            },
        });

        return { cardUrl: idCard.cardUrl, issuedAt: idCard.issuedAt };
    },

    async getResultCard(
        schoolId: string,
        studentId: string,
        academicYearId?: string,
    ) {
        const student = await prisma.student.findFirst({
            where: { id: studentId, schoolId },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        const where: any = { studentId };
        if (academicYearId) {
            where.examSchedule = { academicYearId };
        }

        const results = await prisma.examResult.findMany({
            where,
            include: {
                examSchedule: {
                    select: {
                        id: true,
                        name: true,
                        examType: true,
                        startDate: true,
                        resultPublishedAt: true,
                    },
                },
                subject: {
                    select: {
                        id: true,
                        name: true,
                        nameBn: true,
                        fullMarks: true,
                        passMarks: true,
                    },
                },
            },
            orderBy: { createdAt: "desc" },
        });

        return results;
    },
};

// ══════════════════════════════════════════════════════════════
// GUARDIAN SERVICE
// ══════════════════════════════════════════════════════════════

export const guardianService = {
    async list(schoolId: string, studentId: string) {
        const student = await prisma.student.findFirst({
            where: { id: studentId, schoolId },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        return prisma.studentGuardian.findMany({
            where: { studentId },
            orderBy: [{ isEmergency: "desc" }, { createdAt: "asc" } as any],
        });
    },

    async create(
        schoolId: string,
        studentId: string,
        input: CreateGuardianInput,
    ) {
        const student = await prisma.student.findFirst({
            where: { id: studentId, schoolId },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        return prisma.studentGuardian.create({
            data: { studentId, ...input },
        });
    },

    async update(
        schoolId: string,
        studentId: string,
        guardianId: string,
        input: UpdateGuardianInput,
    ) {
        const student = await prisma.student.findFirst({
            where: { id: studentId, schoolId },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        const guardian = await prisma.studentGuardian.findFirst({
            where: { id: guardianId, studentId },
        });
        if (!guardian) throw new Error("GUARDIAN_NOT_FOUND");

        return prisma.studentGuardian.update({
            where: { id: guardianId },
            data: input,
        });
    },

    async delete(schoolId: string, studentId: string, guardianId: string) {
        const student = await prisma.student.findFirst({
            where: { id: studentId, schoolId },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        const guardian = await prisma.studentGuardian.findFirst({
            where: { id: guardianId, studentId },
        });
        if (!guardian) throw new Error("GUARDIAN_NOT_FOUND");

        await prisma.studentGuardian.delete({ where: { id: guardianId } });
    },
};

// ══════════════════════════════════════════════════════════════
// STUDENT ATTENDANCE SERVICE
// ══════════════════════════════════════════════════════════════

export const studentAttendanceService = {
    async list(
        schoolId: string,
        query: {
            sectionId: string;
            date?: string;
            month?: number;
            year?: number;
        },
    ) {
        const { sectionId, date, month, year } = query;

        // Verify section belongs to school
        const section = await prisma.section.findFirst({
            where: { id: sectionId, class: { schoolWing: { schoolId } } },
        });
        if (!section) throw new Error("SECTION_NOT_FOUND");

        const where: any = { sectionId };

        if (date) {
            const d = new Date(date);
            where.date = d;
        } else if (month && year) {
            where.date = {
                gte: new Date(year, month - 1, 1),
                lt: new Date(year, month, 1),
            };
        }

        return prisma.studentAttendance.findMany({
            where,
            select: {
                studentId: true,
                date: true,
                status: true,
                note: true,
            },
            orderBy: { date: "desc" },
        });
    },

    async bulkCreate(schoolId: string, input: BulkStudentAttendanceInput) {
        const { sectionId, date, records } = input;

        const section = await prisma.section.findFirst({
            where: { id: sectionId, class: { schoolWing: { schoolId } } },
        });
        if (!section) throw new Error("SECTION_NOT_FOUND");

        const attendanceDate = new Date(date);

        await prisma.$transaction(
            records.map((r) =>
                prisma.studentAttendance.upsert({
                    where: {
                        studentId_date: {
                            studentId: r.studentId,
                            date: attendanceDate,
                        },
                    },
                    update: { status: r.status, note: r.note },
                    create: {
                        studentId: r.studentId,
                        sectionId,
                        date: attendanceDate,
                        status: r.status,
                        note: r.note,
                        takenBy: "system", // should be replaced with req.user.id
                    },
                }),
            ),
        );
    },

    async monthlyReport(
        schoolId: string,
        sectionId: string,
        month: number,
        year: number,
    ) {
        const section = await prisma.section.findFirst({
            where: { id: sectionId, class: { schoolWing: { schoolId } } },
        });
        if (!section) throw new Error("SECTION_NOT_FOUND");

        const students = await prisma.student.findMany({
            where: { sectionId, isActive: true },
            select: { id: true, name: true },
        });

        const from = new Date(year, month - 1, 1);
        const to = new Date(year, month, 1);

        const attendances = await prisma.studentAttendance.findMany({
            where: {
                sectionId,
                date: { gte: from, lt: to },
            },
            select: { studentId: true, status: true },
        });

        return students.map((student) => {
            const records = attendances.filter(
                (a) => a.studentId === student.id,
            );
            const totalPresent = records.filter(
                (r) => r.status === "PRESENT",
            ).length;
            const totalAbsent = records.filter(
                (r) => r.status === "ABSENT",
            ).length;
            const totalLate = records.filter((r) => r.status === "LATE").length;
            const total = records.length;

            return {
                studentId: student.id,
                studentName: student.name,
                totalPresent,
                totalAbsent,
                totalLate,
                attendancePercentage:
                    total > 0
                        ? Math.round((totalPresent / total) * 100 * 100) / 100
                        : 0,
            };
        });
    },
};

// ══════════════════════════════════════════════════════════════
// PROMOTION SERVICE
// ══════════════════════════════════════════════════════════════

export const promotionService = {
    async bulkPromote(
        schoolId: string,
        userId: string,
        input: BulkPromotionInput,
    ) {
        const { academicYearId, fromSectionId, records } = input;

        const section = await prisma.section.findFirst({
            where: { id: fromSectionId, class: { schoolWing: { schoolId } } },
        });
        if (!section) throw new Error("SECTION_NOT_FOUND");

        await prisma.$transaction(
            records.map((r) =>
                prisma.promotionRecord.upsert({
                    where: {
                        studentId_academicYearId: {
                            studentId: r.studentId,
                            academicYearId,
                        },
                    },
                    update: {
                        status: r.status,
                        toSectionId: r.toSectionId,
                        groupAssigned: r.groupAssigned ?? "NONE",
                        promotedAt: new Date(),
                        promotedBy: userId,
                        fromSectionId,
                    },
                    create: {
                        studentId: r.studentId,
                        academicYearId,
                        fromSectionId,
                        toSectionId: r.toSectionId,
                        status: r.status,
                        groupAssigned: r.groupAssigned ?? "NONE",
                        promotedBy: userId,
                    },
                }),
            ),
        );
    },

    async updateGroup(
        schoolId: string,
        userId: string,
        promotionId: string,
        input: UpdateGroupInput,
    ) {
        const record = await prisma.promotionRecord.findFirst({
            where: {
                id: promotionId,
                student: { schoolId },
            },
        });
        if (!record) throw new Error("PROMOTION_NOT_FOUND");

        return prisma.promotionRecord.update({
            where: { id: promotionId },
            data: {
                groupAssigned: input.groupAssigned,
                groupChangeLog: input.groupChangeLog,
                promotedBy: userId,
            },
        });
    },
};

// ══════════════════════════════════════════════════════════════
// TRANSFER CERTIFICATE SERVICE
// ══════════════════════════════════════════════════════════════

export const transferCertService = {
    async get(schoolId: string, studentId: string) {
        const student = await prisma.student.findFirst({
            where: { id: studentId, schoolId },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        const cert = await prisma.transferCertificate.findUnique({
            where: { studentId },
        });
        if (!cert) throw new Error("TRANSFER_CERTIFICATE_NOT_FOUND");
        return cert;
    },

    async create(
        schoolId: string,
        studentId: string,
        input: TransferCertificateInput,
    ) {
        const student = await prisma.student.findFirst({
            where: { id: studentId, schoolId },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        const existing = await prisma.transferCertificate.findUnique({
            where: { studentId },
        });
        if (existing) throw new Error("TRANSFER_CERTIFICATE_CONFLICT");

        return prisma.transferCertificate.create({
            data: { studentId, ...input },
        });
    },

    async updateStatus(
        schoolId: string,
        studentId: string,
        input: UpdateTransferStatusInput,
    ) {
        const student = await prisma.student.findFirst({
            where: { id: studentId, schoolId },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        const cert = await prisma.transferCertificate.findUnique({
            where: { studentId },
        });
        if (!cert) throw new Error("TRANSFER_CERTIFICATE_NOT_FOUND");

        return prisma.transferCertificate.update({
            where: { studentId },
            data: { status: input.status },
        });
    },
};
