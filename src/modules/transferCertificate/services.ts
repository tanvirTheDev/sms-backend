/** @format */
import { prisma } from "../../lib/prisma";
import { StaffRole } from "../../generated/prisma/enums";
import { generateNextTransferCertSerial } from "../../lib/idGenerator";
import { renderTransferCertificatePdf } from "../../utils/renderTransferCertificatePdf";
import uploadToCloudinary from "../../utils/uploadToCloudinary";
import { TransferCertificateInput, UpdateTransferStatusInput } from "./types";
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
            include: {
                section: {
                    include: { class: { include: { academicYear: true } } },
                },
                guardians: true,
            },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        const existing = await prisma.transferCertificate.findUnique({
            where: { studentId },
        });
        if (existing) throw new Error("TRANSFER_CERTIFICATE_CONFLICT");

        const school = await prisma.school.findUnique({
            where: { id: schoolId },
        });
        if (!school) throw new Error("STUDENT_NOT_FOUND");

        // Head teacher: prefer an active HEADMASTER, fall back to PRINCIPAL.
        const headTeacher =
            (await prisma.staff.findFirst({
                where: { schoolId, role: StaffRole.HEADMASTER, isActive: true },
            })) ??
            (await prisma.staff.findFirst({
                where: { schoolId, role: StaffRole.PRINCIPAL, isActive: true },
            }));

        const father = student.guardians.find((g) => g.relation === "FATHER");
        const mother = student.guardians.find((g) => g.relation === "MOTHER");

        const serialNo = await generateNextTransferCertSerial(schoolId);
        const issuedDate = new Date();
        const fmtDate = (d: Date) => d.toLocaleDateString("en-GB");

        const pdfBuffer = await renderTransferCertificatePdf({
            schoolName: school.name,
            schoolNameBn: school.nameBn,
            schoolAddress: school.address,
            schoolPhone: school.phone,
            establishedYear: school.establishedYear,
            serialNo,
            issuedDate: fmtDate(issuedDate),
            studentName: student.name,
            studentNameBn: student.nameBn,
            fatherName: father?.name ?? null,
            motherName: mother?.name ?? null,
            dateOfBirth: student.dateOfBirth ? fmtDate(student.dateOfBirth) : null,
            rollNo: student.rollNo != null ? String(student.rollNo) : null,
            className: student.section.class.name,
            academicYear: student.section.class.academicYear.year,
            lastExamResult: input.lastExamResult ?? null,
            conductGrade: input.conductGrade ?? null,
            reason: input.reason ?? null,
            characterIssued: input.characterIssued ?? true,
            headTeacherName: headTeacher?.name ?? null,
            headTeacherPhone: headTeacher?.phone ?? school.phone,
        });

        const { url } = await uploadToCloudinary(
            pdfBuffer,
            `tc-${student.studentId}.pdf`,
            `edumanage/schools/${schoolId}/transfer-certificates`,
        );

        return prisma.transferCertificate.create({
            data: {
                studentId,
                serialNo,
                issuedDate,
                certificateUrl: url,
                characterCertUrl: input.characterIssued ?? true ? url : null,
                characterIssuedDate:
                    (input.characterIssued ?? true) ? issuedDate : null,
                ...input,
            },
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
