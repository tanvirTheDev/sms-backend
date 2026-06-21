/** @format */

import {
    CreateStudentInput,
    UpdateStudentInput,
    DropStudentInput,
    ListStudentsQuery,
} from "./types";
import { prisma } from "../../lib/prisma";
import { hashPassword } from "../../utils/token";
import { UserRole } from "../../generated/prisma/enums";
import { generateNextStudentId } from "../../lib/idGenerator";
import { AppError } from "../../utils/AppError";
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

        // Verify section belongs to school — and grab the academic year
        // in the same query, since we need it for studentId generation.
        const section = await prisma.section.findFirst({
            where: {
                id: rest.sectionId,
                class: { schoolWing: { schoolId } },
            },
            select: {
                id: true,
                class: {
                    select: {
                        academicYear: {
                            select: { year: true },
                        },
                    },
                },
            },
        });
        if (!section) throw new AppError("SECTION_NOT_FOUND", 404);

        const school = await prisma.school.findUnique({
            where: { id: schoolId },
            select: { eiin: true },
        });
        if (!school) throw new AppError("SCHOOL_NOT_FOUND", 404);

        // ── Generate studentId ──────────────────────────────────
        const studentId = await generateNextStudentId(
            schoolId,
            school.eiin,
            section.class.academicYear.year, // ← the missing 3rd arg
        );

        const passwordHash = await hashPassword(password);

        const student = await prisma.$transaction(async (tx) => {
            const user = await tx.user.create({
                data: {
                    schoolId,
                    phone: null,
                    passwordHash,
                    loginId: studentId,
                    role: UserRole.STUDENT,
                    isActive: true,
                    isVerified: true,
                },
            });

            return tx.student.create({
                data: { schoolId, userId: user.id, studentId, ...rest },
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

        //TODO: In production this would call a PDF generation service

        // When generating any PDF:
        // const settings = await getSchoolSettings(schoolId);
        // renderPdf({
        //   footerText: settings.footerText ?? school.name,
        //   brandColor: settings.primaryColor ?? '#000000',
        // });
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
