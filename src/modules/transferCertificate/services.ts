/** @format */
import { prisma } from "../../lib/prisma";
import { TransferCertificateInput, UpdateTransferStatusInput } from "../students/types";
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
