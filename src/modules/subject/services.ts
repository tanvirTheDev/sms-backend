/** @format */

import { prisma } from "../../lib/prisma";
import { Wing, SubjectGroup } from "../../generated/prisma/enums";
import {
    CreateSubjectBody,
    UpdateSubjectBody,
    ClassSubjectBody,
} from "./schema";

// ─── Subject Service ───────────────────────────────────────────

export const subjectService = {
    async list(schoolId: string, wing?: Wing, subjectGroup?: SubjectGroup) {
        const where: any = { schoolId };
        if (wing) where.wing = wing;
        if (subjectGroup) where.subjectGroup = subjectGroup;

        return prisma.subject.findMany({
            where,
            orderBy: [
                { wing: "asc" },
                { subjectGroup: "asc" },
                { name: "asc" },
            ],
            select: {
                id: true,
                schoolId: true,
                name: true,
                nameBn: true,
                code: true,
                wing: true,
                subjectGroup: true,
                isOptional: true,
                isCompulsory: true,
                fullMarks: true,
                passMarks: true,
                theoryMarks: true,
                practicalMarks: true,
                practicalPassMarks: true,
                createdAt: true,
            },
        });
    },

    async getById(schoolId: string, id: string) {
        const subject = await prisma.subject.findFirst({
            where: { id, schoolId },
            select: {
                id: true,
                schoolId: true,
                name: true,
                nameBn: true,
                code: true,
                wing: true,
                subjectGroup: true,
                isOptional: true,
                isCompulsory: true,
                fullMarks: true,
                passMarks: true,
                theoryMarks: true,
                practicalMarks: true,
                practicalPassMarks: true,
                createdAt: true,
                _count: {
                    select: { classSubjects: true },
                },
            },
        });

        if (!subject) throw new Error("SUBJECT_NOT_FOUND");
        return subject;
    },

    async create(schoolId: string, body: CreateSubjectBody) {
        // Check unique: schoolId + name + wing + subjectGroup
        const existing = await prisma.subject.findUnique({
            where: {
                schoolId_name_wing_subjectGroup: {
                    schoolId,
                    name: body.name,
                    wing: body.wing,
                    subjectGroup: body.subjectGroup ?? SubjectGroup.NONE,
                },
            },
        });
        if (existing) throw new Error("SUBJECT_CONFLICT");

        return prisma.subject.create({
            data: { schoolId, ...body },
        });
    },

    async update(schoolId: string, id: string, body: UpdateSubjectBody) {
        const subject = await prisma.subject.findFirst({
            where: { id, schoolId },
        });
        if (!subject) throw new Error("SUBJECT_NOT_FOUND");

        // Check name+wing+group uniqueness if any of those change
        if (body.name || body.wing || body.subjectGroup) {
            const newName = body.name ?? subject.name;
            const newWing = body.wing ?? subject.wing;
            const newGroup = body.subjectGroup ?? subject.subjectGroup;

            if (
                newName !== subject.name ||
                newWing !== subject.wing ||
                newGroup !== subject.subjectGroup
            ) {
                const existing = await prisma.subject.findUnique({
                    where: {
                        schoolId_name_wing_subjectGroup: {
                            schoolId,
                            name: newName,
                            wing: newWing,
                            subjectGroup: newGroup,
                        },
                    },
                });
                if (existing && existing.id !== id)
                    throw new Error("SUBJECT_CONFLICT");
            }
        }

        return prisma.subject.update({
            where: { id },
            data: body,
        });
    },

    async delete(schoolId: string, id: string) {
        const subject = await prisma.subject.findFirst({
            where: { id, schoolId },
        });
        if (!subject) throw new Error("SUBJECT_NOT_FOUND");

        // Block if subject is assigned to any class
        const assignedCount = await prisma.classSubject.count({
            where: { subjectId: id },
        });
        if (assignedCount > 0) throw new Error("SUBJECT_IN_USE");

        return prisma.subject.delete({ where: { id } });
    },
};

// ─── Class Subject Service ─────────────────────────────────────

export const classSubjectService = {
    async list(schoolId: string, classId: string) {
        // Verify class belongs to school
        const cls = await prisma.class.findFirst({
            where: { id: classId, schoolWing: { schoolId } },
        });
        if (!cls) throw new Error("CLASS_NOT_FOUND");

        return prisma.classSubject.findMany({
            where: { classId },
            select: {
                id: true,
                classId: true,
                teacherId: true,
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
                        theoryMarks: true,
                        practicalMarks: true,
                        practicalPassMarks: true,
                    },
                },
                teacher: {
                    select: {
                        id: true,
                        name: true,
                        nameBn: true,
                        designation: true,
                    },
                },
            },
        });
    },

    async assign(schoolId: string, classId: string, body: ClassSubjectBody) {
        // Verify class belongs to school
        const cls = await prisma.class.findFirst({
            where: { id: classId, schoolWing: { schoolId } },
        });
        if (!cls) throw new Error("CLASS_NOT_FOUND");

        // Verify subject belongs to school
        const subject = await prisma.subject.findFirst({
            where: { id: body.subjectId, schoolId },
        });
        if (!subject) throw new Error("SUBJECT_NOT_FOUND");

        // Verify teacher belongs to school if provided
        if (body.teacherId) {
            const teacher = await prisma.staff.findFirst({
                where: { id: body.teacherId, schoolId },
            });
            if (!teacher) throw new Error("TEACHER_NOT_FOUND");
        }

        // Check already assigned
        const existing = await prisma.classSubject.findUnique({
            where: {
                classId_subjectId: { classId, subjectId: body.subjectId },
            },
        });
        if (existing) throw new Error("SUBJECT_ALREADY_ASSIGNED");

        return prisma.classSubject.create({
            data: {
                classId,
                subjectId: body.subjectId,
                teacherId: body.teacherId ?? null,
            },
            include: {
                subject: {
                    select: {
                        id: true,
                        name: true,
                        nameBn: true,
                        code: true,
                        wing: true,
                        subjectGroup: true,
                        fullMarks: true,
                        passMarks: true,
                    },
                },
            },
        });
    },

    async remove(schoolId: string, classId: string, id: string) {
        // Verify class belongs to school
        const cls = await prisma.class.findFirst({
            where: { id: classId, schoolWing: { schoolId } },
        });
        if (!cls) throw new Error("CLASS_NOT_FOUND");

        const classSubject = await prisma.classSubject.findFirst({
            where: { id, classId },
        });
        if (!classSubject) throw new Error("CLASS_SUBJECT_NOT_FOUND");

        // Block if exam results exist for this subject in this class
        const resultCount = await prisma.examResult.count({
            where: { subjectId: classSubject.subjectId },
        });
        if (resultCount > 0) throw new Error("SUBJECT_HAS_RESULTS");

        return prisma.classSubject.delete({ where: { id } });
    },
};
