/** @format */

import { prisma } from "../../lib/prisma";
import type { RoutineBody } from "./schema";

// ─── Error Codes ────────────────────────────────────────────────

export const ROUTINE_ERRORS = {
    NOT_FOUND: "ROUTINE_NOT_FOUND",
    CONFLICT: "ROUTINE_CONFLICT",
    CLASS_NOT_FOUND: "CLASS_NOT_FOUND",
    SECTION_NOT_FOUND: "SECTION_NOT_FOUND",
    SUBJECT_NOT_FOUND: "SUBJECT_NOT_FOUND",
    TEACHER_NOT_FOUND: "TEACHER_NOT_FOUND",
    CLASS_SUBJECT_MISMATCH: "CLASS_SUBJECT_MISMATCH",
} as const;

// ─── Helpers ────────────────────────────────────────────────────

async function assertClassBelongsToSchool(
    schoolId: string,
    classId: string,
): Promise<void> {
    const cls = await prisma.class.findFirst({
        where: {
            id: classId,
            schoolWing: { schoolId },
        },
    });
    if (!cls) throw new Error(ROUTINE_ERRORS.CLASS_NOT_FOUND);
}

async function assertSectionBelongsToClass(
    sectionId: string,
    classId: string,
): Promise<void> {
    const section = await prisma.section.findFirst({
        where: { id: sectionId, classId },
    });
    if (!section) throw new Error(ROUTINE_ERRORS.SECTION_NOT_FOUND);
}

async function assertSubjectBelongsToClass(
    subjectId: string,
    classId: string,
    schoolId: string,
): Promise<void> {
    const cs = await prisma.classSubject.findFirst({
        where: { classId, subjectId, class: { schoolWing: { schoolId } } },
    });
    if (!cs) throw new Error(ROUTINE_ERRORS.CLASS_SUBJECT_MISMATCH);
}

async function assertTeacherBelongsToSchool(
    teacherId: string,
    schoolId: string,
): Promise<void> {
    const teacher = await prisma.staff.findFirst({
        where: { id: teacherId, schoolId },
    });
    if (!teacher) throw new Error(ROUTINE_ERRORS.TEACHER_NOT_FOUND);
}

// ─── Routine Select ─────────────────────────────────────────────

const routineSelect = {
    id: true,
    classId: true,
    sectionId: true,
    dayOfWeek: true,
    periodNo: true,
    startTime: true,
    endTime: true,
    room: true,
    subject: {
        select: {
            id: true,
            name: true,
            nameBn: true,
            code: true,
            wing: true,
            subjectGroup: true,
            isOptional: true,
            isCompulsory: true,
            fullMarks: true,
            passMarks: true,
        },
    },
    teacher: {
        select: {
            id: true,
            name: true,
            nameBn: true,
            designation: true,
            role: true,
            phone: true,
        },
    },
    section: {
        select: {
            id: true,
            name: true,
        },
    },
} as const;

// ─── Service ────────────────────────────────────────────────────

export const routineService = {
    /**
     * List all routine entries for a class.
     * Optionally filter by sectionId or dayOfWeek.
     */
    async list(
        schoolId: string,
        classId: string,
        filters: { sectionId?: string; dayOfWeek?: number } = {},
    ) {
        await assertClassBelongsToSchool(schoolId, classId);

        const where: Record<string, unknown> = { classId };
        if (filters.sectionId !== undefined)
            where.sectionId = filters.sectionId;
        if (filters.dayOfWeek !== undefined)
            where.dayOfWeek = filters.dayOfWeek;

        const data = await prisma.routine.findMany({
            where,
            select: routineSelect,
            orderBy: [{ dayOfWeek: "asc" }, { periodNo: "asc" }],
        });

        return data;
    },

    /**
     * Create a new routine entry.
     * Validates: class → school, section → class, subject assigned to class,
     * teacher belongs to school, and the unique constraint
     * (classId, sectionId, dayOfWeek, startTime).
     */
    async create(schoolId: string, classId: string, body: RoutineBody) {
        await assertClassBelongsToSchool(schoolId, classId);

        if (body.sectionId)
            await assertSectionBelongsToClass(body.sectionId, classId);

        await assertSubjectBelongsToClass(body.subjectId, classId, schoolId);
        await assertTeacherBelongsToSchool(body.teacherId, schoolId);

        // Check unique constraint manually for a friendlier error
        const conflict = await prisma.routine.findUnique({
            where: {
                classId_sectionId_dayOfWeek_startTime: {
                    classId,
                    sectionId: body.sectionId ?? null,
                    dayOfWeek: body.dayOfWeek,
                    startTime: body.startTime,
                },
            },
        });
        if (conflict) throw new Error(ROUTINE_ERRORS.CONFLICT);

        const data = await prisma.routine.create({
            data: {
                classId,
                sectionId: body.sectionId ?? null,
                subjectId: body.subjectId,
                teacherId: body.teacherId,
                dayOfWeek: body.dayOfWeek,
                periodNo: body.periodNo,
                startTime: body.startTime,
                endTime: body.endTime,
                room: body.room ?? null,
            },
            select: routineSelect,
        });

        return data;
    },

    /**
     * Update a routine entry (partial).
     */
    async update(
        schoolId: string,
        classId: string,
        id: string,
        body: Partial<RoutineBody>,
    ) {
        await assertClassBelongsToSchool(schoolId, classId);

        const existing = await prisma.routine.findFirst({
            where: { id, classId },
        });
        if (!existing) throw new Error(ROUTINE_ERRORS.NOT_FOUND);

        if (body.sectionId)
            await assertSectionBelongsToClass(body.sectionId, classId);
        if (body.subjectId)
            await assertSubjectBelongsToClass(
                body.subjectId,
                classId,
                schoolId,
            );
        if (body.teacherId)
            await assertTeacherBelongsToSchool(body.teacherId, schoolId);

        // Check unique constraint on the new combination if time/day/section change
        const newDay = body.dayOfWeek ?? existing.dayOfWeek;
        const newStart = body.startTime ?? existing.startTime;
        const newSection =
            body.sectionId !== undefined
                ? (body.sectionId ?? null)
                : existing.sectionId;

        const conflict = await prisma.routine.findFirst({
            where: {
                classId,
                sectionId: newSection,
                dayOfWeek: newDay,
                startTime: newStart,
                NOT: { id },
            },
        });
        if (conflict) throw new Error(ROUTINE_ERRORS.CONFLICT);

        const data = await prisma.routine.update({
            where: { id },
            data: {
                ...(body.sectionId !== undefined && {
                    sectionId: body.sectionId,
                }),
                ...(body.subjectId && { subjectId: body.subjectId }),
                ...(body.teacherId && { teacherId: body.teacherId }),
                ...(body.dayOfWeek !== undefined && {
                    dayOfWeek: body.dayOfWeek,
                }),
                ...(body.periodNo !== undefined && {
                    periodNo: body.periodNo,
                }),
                ...(body.startTime && { startTime: body.startTime }),
                ...(body.endTime && { endTime: body.endTime }),
                ...(body.room !== undefined && { room: body.room }),
            },
            select: routineSelect,
        });

        return data;
    },

    /**
     * Delete a routine entry.
     */
    async delete(schoolId: string, classId: string, id: string) {
        await assertClassBelongsToSchool(schoolId, classId);

        const existing = await prisma.routine.findFirst({
            where: { id, classId },
        });
        if (!existing) throw new Error(ROUTINE_ERRORS.NOT_FOUND);

        await prisma.routine.delete({ where: { id } });
    },
};
