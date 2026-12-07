/** @format */

import { prisma } from "../../lib/prisma";
import { hashPassword } from "../../utils/token";
import { UserRole, PaymentStatus } from "../../generated/prisma/enums";
import {
    generateNextStudentId,
    generateNextApplicationNo,
    generateNextReceiptNumber,
} from "../../lib/idGenerator";
import { AppError } from "../../utils/AppError";
import type {
    CreateAdmissionInput,
    UpdateAdmissionInput,
    AdmitApplicationInput,
    RejectApplicationInput,
    ListAdmissionsQuery,
} from "./types";

// ─── Select shapes ────────────────────────────────────────────

const admissionSummarySelect = {
    id: true,
    schoolId: true,
    applicationNo: true,
    name: true,
    nameBn: true,
    gender: true,
    photo: true,
    guardianName: true,
    guardianPhone: true,
    admissionFee: true,
    feeStatus: true,
    status: true,
    appliedAt: true,
    admittedAt: true,
    desiredClass: { select: { id: true, name: true } },
} as const;

const admissionDetailSelect = {
    id: true,
    schoolId: true,
    applicationNo: true,
    name: true,
    nameBn: true,
    birthRegNo: true,
    nid: true,
    gender: true,
    religion: true,
    bloodGroup: true,
    dateOfBirth: true,
    photo: true,
    address: true,
    previousSchool: true,
    desiredClassId: true,
    desiredClass: { select: { id: true, name: true } },
    guardianName: true,
    guardianPhone: true,
    guardianRelation: true,
    admissionFee: true,
    feePaidAmount: true,
    feeStatus: true,
    feePaymentMethod: true,
    feeTransactionId: true,
    feePaidAt: true,
    status: true,
    rejectReason: true,
    studentId: true,
    appliedAt: true,
    admittedAt: true,
    createdAt: true,
    updatedAt: true,
} as const;

// ══════════════════════════════════════════════════════════════
// SERVICE
// ══════════════════════════════════════════════════════════════

export async function list(schoolId: string, query: ListAdmissionsQuery) {
    const { page, limit, search, status, desiredClassId } = query;
    const skip = (page - 1) * limit;

    const where: any = { schoolId };
    if (status) where.status = status;
    if (desiredClassId) where.desiredClassId = desiredClassId;
    if (search) {
        where.OR = [
            { name: { contains: search, mode: "insensitive" } },
            { applicationNo: { contains: search, mode: "insensitive" } },
            { guardianPhone: { contains: search } },
        ];
    }

    const [data, total] = await Promise.all([
        prisma.admissionApplication.findMany({
            where,
            select: admissionSummarySelect,
            orderBy: { appliedAt: "desc" },
            skip,
            take: limit,
        }),
        prisma.admissionApplication.count({ where }),
    ]);

    return {
        data,
        meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
}

export async function getById(schoolId: string, id: string) {
    const data = await prisma.admissionApplication.findFirst({
        where: { id, schoolId },
        select: admissionDetailSelect,
    });
    if (!data) throw new AppError("ADMISSION_NOT_FOUND", 404);
    return data;
}

export async function create(schoolId: string, input: CreateAdmissionInput) {
    const desiredClass = await prisma.class.findFirst({
        where: { id: input.desiredClassId, schoolWing: { schoolId } },
        select: { id: true },
    });
    if (!desiredClass) throw new AppError("CLASS_NOT_FOUND", 404);

    const applicationNo = await generateNextApplicationNo(schoolId);

    return prisma.admissionApplication.create({
        data: {
            schoolId,
            applicationNo,
            ...input,
        },
        select: admissionSummarySelect,
    });
}

export async function update(
    schoolId: string,
    id: string,
    input: UpdateAdmissionInput,
) {
    const application = await prisma.admissionApplication.findFirst({
        where: { id, schoolId },
    });
    if (!application) throw new AppError("ADMISSION_NOT_FOUND", 404);
    if (application.status !== "APPLIED") throw new AppError("ADMISSION_ALREADY_PROCESSED", 400);

    if (input.desiredClassId) {
        const desiredClass = await prisma.class.findFirst({
            where: { id: input.desiredClassId, schoolWing: { schoolId } },
            select: { id: true },
        });
        if (!desiredClass) throw new AppError("CLASS_NOT_FOUND", 404);
    }

    return prisma.admissionApplication.update({
        where: { id },
        data: input,
        select: admissionDetailSelect,
    });
}

export async function cancel(schoolId: string, id: string) {
    const application = await prisma.admissionApplication.findFirst({
        where: { id, schoolId },
    });
    if (!application) throw new AppError("ADMISSION_NOT_FOUND", 404);
    if (application.status !== "APPLIED") throw new AppError("ADMISSION_ALREADY_PROCESSED", 400);

    await prisma.admissionApplication.delete({ where: { id } });
}

export async function reject(
    schoolId: string,
    id: string,
    input: RejectApplicationInput,
) {
    const application = await prisma.admissionApplication.findFirst({
        where: { id, schoolId },
    });
    if (!application) throw new AppError("ADMISSION_NOT_FOUND", 404);
    if (application.status !== "APPLIED") throw new AppError("ADMISSION_ALREADY_PROCESSED", 400);

    return prisma.admissionApplication.update({
        where: { id },
        data: { status: "REJECTED", rejectReason: input.rejectReason },
        select: admissionDetailSelect,
    });
}

// ─── Admit: application → enrolled Student (+ guardian) ───────

export async function admit(
    schoolId: string,
    id: string,
    input: AdmitApplicationInput,
) {
    const application = await prisma.admissionApplication.findFirst({
        where: { id, schoolId },
    });
    if (!application) throw new AppError("ADMISSION_NOT_FOUND", 404);
    if (application.status !== "APPLIED") throw new AppError("ADMISSION_ALREADY_PROCESSED", 400);

    const section = await prisma.section.findFirst({
        where: { id: input.sectionId, class: { schoolWing: { schoolId } } },
        select: {
            id: true,
            class: {
                select: {
                    academicYear: { select: { id: true, year: true } },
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

    const studentId = await generateNextStudentId(
        schoolId,
        school.eiin,
        section.class.academicYear.year,
    );

    const passwordHash = await hashPassword(input.password);

    // ── Admission fee settlement ────────────────────────────────
    const admissionFee = application.admissionFee
        ? Number(application.admissionFee)
        : 0;
    const feePaidAmount = Math.min(input.feePaidAmount ?? 0, admissionFee);
    const feeStatus: PaymentStatus =
        feePaidAmount >= admissionFee && admissionFee > 0
            ? PaymentStatus.PAID
            : feePaidAmount > 0
              ? PaymentStatus.PARTIAL
              : PaymentStatus.UNPAID;
    const feeReceiptNo =
        feePaidAmount > 0 ? await generateNextReceiptNumber(schoolId) : null;
    const feePaidAt = feePaidAmount > 0 ? new Date() : null;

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

        const student = await tx.student.create({
            data: {
                schoolId,
                userId: user.id,
                studentId,
                sectionId: input.sectionId,
                name: application.name,
                nameBn: application.nameBn,
                birthRegNo: application.birthRegNo,
                nid: application.nid,
                gender: application.gender,
                religion: application.religion,
                bloodGroup: application.bloodGroup,
                dateOfBirth: application.dateOfBirth,
                photo: application.photo,
                address: application.address,
                previousSchool: application.previousSchool,
            },
        });

        await tx.studentGuardian.create({
            data: {
                studentId: student.id,
                relation: application.guardianRelation,
                name: application.guardianName,
                phone: application.guardianPhone,
                isEmergency: true,
            },
        });

        if (admissionFee > 0) {
            await tx.feeCollection.create({
                data: {
                    schoolId,
                    studentId: student.id,
                    academicYearId: section.class.academicYear.id,
                    feeType: "ADMISSION",
                    billingYear: section.class.academicYear.year,
                    amount: admissionFee,
                    paidAmount: feePaidAmount,
                    status: feeStatus,
                    paymentMethod: input.paymentMethod ?? null,
                    transactionId: input.transactionId ?? null,
                    receiptNo: feeReceiptNo,
                    paidAt: feePaidAt,
                },
            });
        }

        return tx.admissionApplication.update({
            where: { id },
            data: {
                status: "ADMITTED",
                studentId: student.id,
                admittedAt: new Date(),
                feePaidAmount,
                feeStatus,
                feePaymentMethod: input.paymentMethod ?? null,
                feeTransactionId: input.transactionId ?? null,
                feePaidAt,
            },
            select: admissionDetailSelect,
        });
    });
}
