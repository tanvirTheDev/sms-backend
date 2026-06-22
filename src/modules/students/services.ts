/** @format */

import { prisma } from "../../lib/prisma";
import { hashPassword } from "../../utils/token";
import { UserRole } from "../../generated/prisma/enums";
import { generateNextStudentId } from "../../lib/idGenerator";
import type {
    CreateStudentInput,
    UpdateStudentInput,
    DropStudentInput,
    ListStudentsQuery,
} from "./types";

// ─── Select shapes ────────────────────────────────────────────

const studentSummarySelect = {
    id: true,
    schoolId: true,
    studentId: true,
    name: true,
    nameBn: true,
    gender: true,
    photo: true,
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
} as const;

const studentDetailSelect = {
    id: true,
    schoolId: true,
    studentId: true,
    name: true,
    nameBn: true,
    birthRegNo: true,
    nid: true,
    boardRollNo: true,
    boardRegNo: true,
    gender: true,
    religion: true,
    bloodGroup: true,
    dateOfBirth: true,
    photo: true,
    address: true,
    sectionId: true,
    subjectGroup: true,
    previousSchool: true,
    isActive: true,
    droppedAt: true,
    dropReason: true,
    createdAt: true,
    updatedAt: true,
    section: {
        select: {
            name: true,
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
    guardians: {
        select: {
            id: true,
            relation: true,
            name: true,
            nameBn: true,
            phone: true,
            occupation: true,
            monthlyIncome: true,
            isEmergency: true,
        },
    },
    idCard: {
        select: {
            issuedAt: true,
            expiresAt: true,
            cardUrl: true,
        },
    },
    transportAssignment: {
        select: {
            stopName: true,
            route: { select: { id: true, name: true, fare: true } },
        },
    },
} as const;

// ══════════════════════════════════════════════════════════════
// SERVICE
// ══════════════════════════════════════════════════════════════

export async function list(schoolId: string, query: ListStudentsQuery) {
    const { page, limit, search, sectionId, classId, subjectGroup, isActive } =
        query;
    const skip = (page - 1) * limit;

    const where: any = { schoolId };

    if (isActive !== undefined) where.isActive = isActive;
    if (sectionId) where.sectionId = sectionId;
    if (subjectGroup) where.subjectGroup = subjectGroup;
    if (classId) where.section = { classId };
    if (search) {
        where.OR = [
            { name: { contains: search, mode: "insensitive" } },
            { nameBn: { contains: search, mode: "insensitive" } },
            { studentId: { contains: search, mode: "insensitive" } },
        ];
    }

    const [data, total] = await Promise.all([
        prisma.student.findMany({
            where,
            select: studentSummarySelect,
            orderBy: { createdAt: "desc" },
            skip,
            take: limit,
        }),
        prisma.student.count({ where }),
    ]);

    return {
        data,
        meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
}

export async function getById(schoolId: string, id: string) {
    const student = await prisma.student.findFirst({
        where: { id, schoolId },
        select: studentDetailSelect,
    });
    if (!student) throw "STUDENT_NOT_FOUND";
    return student;
}

export async function create(schoolId: string, input: CreateStudentInput) {
    const { password, ...rest } = input;

    // Verify section belongs to school and pull academic year for ID generation
    const section = await prisma.section.findFirst({
        where: { id: rest.sectionId, class: { schoolWing: { schoolId } } },
        select: {
            id: true,
            class: { select: { academicYear: { select: { year: true } } } },
        },
    });
    if (!section) throw "SECTION_NOT_FOUND";

    const school = await prisma.school.findUnique({
        where: { id: schoolId },
        select: { eiin: true },
    });
    if (!school) throw "SCHOOL_NOT_FOUND";

    // Generate student ID from settings (format, prefix, counter)
    const studentId = await generateNextStudentId(
        schoolId,
        school.eiin,
        section.class.academicYear.year,
    );

    const passwordHash = await hashPassword(password);

    return prisma.$transaction(async (tx) => {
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
            data: {
                schoolId,
                userId: user.id,
                studentId,
                ...rest,
            },
            select: studentSummarySelect,
        });
    });
}

export async function update(
    schoolId: string,
    id: string,
    input: UpdateStudentInput,
) {
    const student = await prisma.student.findFirst({ where: { id, schoolId } });
    if (!student) throw "STUDENT_NOT_FOUND";

    // Validate new section belongs to this school
    if (input.sectionId && input.sectionId !== student.sectionId) {
        const section = await prisma.section.findFirst({
            where: { id: input.sectionId, class: { schoolWing: { schoolId } } },
        });
        if (!section) throw "SECTION_NOT_FOUND";
    }

    return prisma.student.update({
        where: { id },
        data: input,
        select: studentDetailSelect,
    });
}

export async function drop(
    schoolId: string,
    id: string,
    input: DropStudentInput,
) {
    const student = await prisma.student.findFirst({ where: { id, schoolId } });
    if (!student) throw "STUDENT_NOT_FOUND";
    if (!student.isActive) throw "STUDENT_ALREADY_DROPPED";

    await prisma.student.update({
        where: { id },
        data: {
            isActive: false,
            droppedAt: new Date(),
            dropReason: input.dropReason,
        },
    });
}

export async function generateIdCard(schoolId: string, id: string) {
    const student = await prisma.student.findFirst({
        where: { id, schoolId },
        select: { id: true, name: true, studentId: true },
    });
    if (!student) throw "STUDENT_NOT_FOUND";

    // TODO: call actual PDF generation service with school branding:
    // const settings = await getCachedSchoolSettings(schoolId);
    // const school = await prisma.school.findUnique({ where: { id: schoolId } });
    // const cardUrl = await renderIdCardPdf(student, school, settings);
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
}

export async function getResultCard(
    schoolId: string,
    studentId: string,
    academicYearId?: string,
) {
    const student = await prisma.student.findFirst({
        where: { id: studentId, schoolId },
    });
    if (!student) throw "STUDENT_NOT_FOUND";

    const where: any = { studentId };
    if (academicYearId) {
        where.examSchedule = { academicYearId };
    }

    return prisma.examResult.findMany({
        where,
        include: {
            examSchedule: {
                select: {
                    id: true,
                    name: true,
                    examType: true,
                    startDate: true,
                    resultPublishedAt: true,
                    isPublished: true,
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
        orderBy: [
            { examSchedule: { startDate: "asc" } },
            { subject: { name: "asc" } },
        ],
    });
}
