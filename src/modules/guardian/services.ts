/** @format */

import { prisma } from "../../lib/prisma";
import type { GuardianBody } from "./schema";

// ─── Error Codes ────────────────────────────────────────────────

export const GUARDIAN_ERRORS = {
    STUDENT_NOT_FOUND: "STUDENT_NOT_FOUND",
    GUARDIAN_NOT_FOUND: "GUARDIAN_NOT_FOUND",
    /**
     * A student can only have one guardian of each relation type
     * (e.g. one FATHER). Attempting to add a second one of the same
     * relation triggers this error.
     */
    RELATION_CONFLICT: "GUARDIAN_RELATION_CONFLICT",
    /**
     * The emergency contact can only be removed if at least one other
     * guardian remains, to avoid leaving a student with no contact.
     */
    LAST_EMERGENCY_CONTACT: "GUARDIAN_LAST_EMERGENCY_CONTACT",
} as const;

// ─── Helpers ────────────────────────────────────────────────────

/**
 * Verify the student exists within the given school.
 * Returns the internal student record id.
 */
async function assertStudentBelongsToSchool(
    schoolId: string,
    studentId: string,
): Promise<string> {
    const student = await prisma.student.findFirst({
        where: { id: studentId, schoolId },
        select: { id: true },
    });
    if (!student) throw new Error(GUARDIAN_ERRORS.STUDENT_NOT_FOUND);
    return student.id;
}

/**
 * Verify a guardian record exists and belongs to the given student.
 */
async function assertGuardianBelongsToStudent(
    guardianId: string,
    studentId: string,
) {
    const guardian = await prisma.studentGuardian.findFirst({
        where: { id: guardianId, studentId },
    });
    if (!guardian) throw new Error(GUARDIAN_ERRORS.GUARDIAN_NOT_FOUND);
    return guardian;
}

// ─── Guardian Select ─────────────────────────────────────────────

const guardianSelect = {
    id: true,
    studentId: true,
    relation: true,
    name: true,
    nameBn: true,
    nid: true,
    phone: true,
    occupation: true,
    monthlyIncome: true,
    education: true,
    isEmergency: true,
    // Expose whether a portal login exists for this guardian
    parent: {
        select: {
            id: true,
            userId: true,
        },
    },
} as const;

// ─── Service ────────────────────────────────────────────────────

export const guardianService = {
    /**
     * List all guardians for a student.
     * Ordered: emergency contacts first, then by creation order (Prisma default).
     */
    async list(schoolId: string, studentId: string) {
        await assertStudentBelongsToSchool(schoolId, studentId);

        const data = await prisma.studentGuardian.findMany({
            where: { studentId },
            select: guardianSelect,
            orderBy: [{ isEmergency: "desc" }],
        });

        return data;
    },

    /**
     * Get a single guardian by id.
     */
    async getById(schoolId: string, studentId: string, guardianId: string) {
        await assertStudentBelongsToSchool(schoolId, studentId);

        const data = await prisma.studentGuardian.findFirst({
            where: { id: guardianId, studentId },
            select: guardianSelect,
        });
        if (!data) throw new Error(GUARDIAN_ERRORS.GUARDIAN_NOT_FOUND);

        return data;
    },

    /**
     * Add a new guardian to a student.
     *
     * Business rule: Each student may only have one guardian per relation type
     * (e.g. only one FATHER). This keeps the data clean for BD admission forms.
     */
    async create(schoolId: string, studentId: string, body: GuardianBody) {
        await assertStudentBelongsToSchool(schoolId, studentId);

        // Enforce one-per-relation constraint
        const duplicate = await prisma.studentGuardian.findFirst({
            where: { studentId, relation: body.relation },
            select: { id: true },
        });
        if (duplicate) throw new Error(GUARDIAN_ERRORS.RELATION_CONFLICT);

        const data = await prisma.studentGuardian.create({
            data: {
                studentId,
                relation: body.relation,
                name: body.name,
                nameBn: body.nameBn ?? null,
                nid: body.nid ?? null,
                phone: body.phone,
                occupation: body.occupation ?? null,
                monthlyIncome: body.monthlyIncome ?? null,
                education: body.education ?? null,
                isEmergency: body.isEmergency ?? false,
            },
            select: guardianSelect,
        });

        return data;
    },

    /**
     * Partially update a guardian record.
     *
     * If `relation` is being changed, re-check the one-per-relation constraint
     * against the new relation value.
     */
    async update(
        schoolId: string,
        studentId: string,
        guardianId: string,
        body: Partial<GuardianBody>,
    ) {
        await assertStudentBelongsToSchool(schoolId, studentId);
        await assertGuardianBelongsToStudent(guardianId, studentId);

        // If changing relation type, check for duplicates on the new relation
        if (body.relation) {
            const duplicate = await prisma.studentGuardian.findFirst({
                where: {
                    studentId,
                    relation: body.relation,
                    NOT: { id: guardianId },
                },
                select: { id: true },
            });
            if (duplicate) throw new Error(GUARDIAN_ERRORS.RELATION_CONFLICT);
        }

        const data = await prisma.studentGuardian.update({
            where: { id: guardianId },
            data: {
                ...(body.relation && { relation: body.relation }),
                ...(body.name && { name: body.name }),
                ...(body.nameBn !== undefined && { nameBn: body.nameBn }),
                ...(body.nid !== undefined && { nid: body.nid }),
                ...(body.phone && { phone: body.phone }),
                ...(body.occupation !== undefined && {
                    occupation: body.occupation,
                }),
                ...(body.monthlyIncome !== undefined && {
                    monthlyIncome: body.monthlyIncome,
                }),
                ...(body.education !== undefined && {
                    education: body.education,
                }),
                ...(body.isEmergency !== undefined && {
                    isEmergency: body.isEmergency,
                }),
            },
            select: guardianSelect,
        });

        return data;
    },

    /**
     * Delete a guardian record.
     *
     * Business rule: Cannot delete the last emergency contact — the school
     * must always have at least one emergency contact on file for safeguarding.
     * This is a common requirement in BD school administration.
     *
     * Note: If the guardian has a linked `Parent` (portal login), that record
     * is also deleted via Prisma cascade (onDelete: Cascade on StudentGuardian).
     */
    async delete(schoolId: string, studentId: string, guardianId: string) {
        await assertStudentBelongsToSchool(schoolId, studentId);
        const guardian = await assertGuardianBelongsToStudent(
            guardianId,
            studentId,
        );

        // Safeguard: cannot remove the last emergency contact
        if (guardian.isEmergency) {
            const emergencyCount = await prisma.studentGuardian.count({
                where: { studentId, isEmergency: true },
            });
            if (emergencyCount <= 1) {
                throw new Error(GUARDIAN_ERRORS.LAST_EMERGENCY_CONTACT);
            }
        }

        await prisma.studentGuardian.delete({ where: { id: guardianId } });
    },
};
