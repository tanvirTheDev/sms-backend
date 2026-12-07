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
import { AppError } from "../../utils/AppError";
import { renderIdCardPdf } from "../../utils/renderIdCardPdf";
import { renderIdCardBatchPdf } from "../../utils/renderIdCardBatchPdf";
import { signQrToken } from "../../utils/qrToken";
import QRCode from "qrcode";
import { getCachedSchoolSettings } from "../../cache/scholl-settings";
import uploadToCloudinary from "../../utils/uploadToCloudinary";

// ─── Select shapes ────────────────────────────────────────────

const studentSummarySelect = {
    id: true,
    schoolId: true,
    studentId: true,
    rollNo: true,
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
    rollNo: true,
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
    const [student, school] = await Promise.all([
        prisma.student.findFirst({
            where: { id, schoolId },
            include: {
                section: {
                    include: {
                        class: true,
                    },
                },
            },
        }),
        prisma.school.findUnique({ where: { id: schoolId } }),
    ]);

    if (!student) throw new AppError("STUDENT_NOT_FOUND", 404);
    if (!school) throw new AppError("SCHOOL_NOT_FOUND", 404);

    const settings = await prisma.schoolSettings.findUnique({
        where: { schoolId },
    });

    if (!settings) throw new AppError("SCHOOL_NOT_FOUND", 404);

    // Regenerating a card bumps qrVersion — previously printed QR codes
    // stop verifying (QR_REVOKED) from this point on.
    const existingCard = await prisma.studentIdCard.findUnique({
        where: { studentId: id },
        select: { qrVersion: true },
    });
    const qrVersion = (existingCard?.qrVersion ?? 0) + 1;
    const qrPayload = signQrToken(student.id, qrVersion);
    const qrDataUrl = await QRCode.toDataURL(qrPayload, {
        margin: 1,
        width: 256,
        errorCorrectionLevel: "M",
    });

    const issuedAt = new Date();
    const expiresAt = new Date(
        new Date().setFullYear(new Date().getFullYear() + 1),
    );
    const fmtDate = (d: Date) => d.toLocaleDateString("en-GB");

    const pdfBuffer = await renderIdCardPdf({
        studentName: student.name,
        studentNameBn: student.nameBn,
        studentRollId: student.studentId,
        photoUrl: student.photo,
        schoolName: school.name,
        schoolLogo: school.logoUrl ?? null,
        primaryColor: settings.primaryColor ?? "#1e40af",
        className: student.section.class.name,
        sectionName: student.section.name,
        bloodGroup: student.bloodGroup,
        dateOfBirth: student.dateOfBirth
            ? fmtDate(student.dateOfBirth)
            : null,
        qrDataUrl,
        issuedAt: fmtDate(issuedAt),
        validUntil: fmtDate(expiresAt),
    });

    const { url } = await uploadToCloudinary(
        pdfBuffer,
        `id-card-${student.studentId}.pdf`,
        `edumanage/schools/${schoolId}/id-cards`,
    );

    const idCard = await prisma.studentIdCard.upsert({
        where: { studentId: id },
        update: {
            issuedAt,
            cardUrl: url,
            expiresAt,
            qrVersion,
        },
        create: {
            studentId: id,
            cardUrl: url,
            expiresAt,
            qrVersion,
        },
    });

    return {
        cardUrl: idCard.cardUrl,
        issuedAt: idCard.issuedAt,
        expiresAt: idCard.expiresAt,
        qrVersion: idCard.qrVersion,
    };
}

// ─── GET /schools/:schoolId/students/id-cards/bulk?sectionId= ─
// All active students of one section, as one multi-page PDF (one
// CR80 card per page). Reuses each student's current qrVersion —
// this is a download, not a reissue, so it never bumps a version
// (students never individually issued default to version 1, same
// as the attendance QR verifier already assumes).
export async function bulkGenerateIdCards(schoolId: string, sectionId: string) {
    const section = await prisma.section.findFirst({
        where: { id: sectionId, class: { schoolWing: { schoolId } } },
        include: { class: true },
    });
    if (!section) throw new AppError("SECTION_NOT_FOUND", 404);

    const school = await prisma.school.findUnique({ where: { id: schoolId } });
    if (!school) throw new AppError("SCHOOL_NOT_FOUND", 404);

    const settings = await prisma.schoolSettings.findUnique({
        where: { schoolId },
    });
    if (!settings) throw new AppError("SCHOOL_NOT_FOUND", 404);

    const students = await prisma.student.findMany({
        where: { sectionId, isActive: true },
        orderBy: [{ rollNo: "asc" }, { name: "asc" }],
    });
    if (students.length === 0) throw new AppError("NO_STUDENTS_IN_SECTION", 404);

    const existingCards = await prisma.studentIdCard.findMany({
        where: { studentId: { in: students.map((s) => s.id) } },
        select: { studentId: true, qrVersion: true },
    });
    const qrVersionByStudent = new Map(
        existingCards.map((c) => [c.studentId, c.qrVersion]),
    );

    const issuedAt = new Date();
    const expiresAt = new Date(
        new Date().setFullYear(new Date().getFullYear() + 1),
    );
    const fmtDate = (d: Date) => d.toLocaleDateString("en-GB");
    const primaryColor = settings.primaryColor ?? "#1e40af";

    const cards = await Promise.all(
        students.map(async (student) => {
            const qrVersion = qrVersionByStudent.get(student.id) ?? 1;
            const qrPayload = signQrToken(student.id, qrVersion);
            const qrDataUrl = await QRCode.toDataURL(qrPayload, {
                margin: 1,
                width: 256,
                errorCorrectionLevel: "M",
            });

            return {
                studentName: student.name,
                studentNameBn: student.nameBn,
                studentRollId: student.studentId,
                photoUrl: student.photo,
                schoolName: school.name,
                schoolLogo: school.logoUrl ?? null,
                primaryColor,
                className: section.class.name,
                sectionName: section.name,
                bloodGroup: student.bloodGroup,
                dateOfBirth: student.dateOfBirth
                    ? fmtDate(student.dateOfBirth)
                    : null,
                qrDataUrl,
                issuedAt: fmtDate(issuedAt),
                validUntil: fmtDate(expiresAt),
            };
        }),
    );

    const pdfBuffer = await renderIdCardBatchPdf({ primaryColor, cards });

    const safeName = `${section.class.name}-${section.name}`.replace(
        /[^a-zA-Z0-9-]+/g,
        "_",
    );
    const { url } = await uploadToCloudinary(
        pdfBuffer,
        `id-cards-${safeName}-${Date.now()}.pdf`,
        `edumanage/schools/${schoolId}/id-cards/bulk`,
    );

    return {
        url,
        count: students.length,
        className: section.class.name,
        sectionName: section.name,
    };
}

// ─── GET /schools/:schoolId/students/:id/qr ────────────────────
// On-screen QR (no PDF/Cloudinary) — for display in the student
// profile and for reprinting labels. Uses the CURRENT qrVersion:
// does not revoke existing cards.
export async function getStudentQr(schoolId: string, id: string) {
    const student = await prisma.student.findFirst({
        where: { id, schoolId },
        select: { id: true, name: true, studentId: true },
    });
    if (!student) throw new AppError("STUDENT_NOT_FOUND", 404);

    const card = await prisma.studentIdCard.findUnique({
        where: { studentId: id },
        select: { qrVersion: true, expiresAt: true },
    });
    const version = card?.qrVersion ?? 1;
    const payload = signQrToken(student.id, version);
    const qrDataUrl = await QRCode.toDataURL(payload, {
        margin: 1,
        width: 256,
        errorCorrectionLevel: "M",
    });

    return {
        payload,
        qrDataUrl,
        version,
        expiresAt: card?.expiresAt ?? null,
    };
}

