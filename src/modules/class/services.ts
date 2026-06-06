/** @format */

import { prisma } from "../../lib/prisma";
import {
    CreateClassBody,
    UpdateClassBody,
    CreateSectionBody,
    UpdateSectionBody,
} from "./schema";

// ─── Class Service ─────────────────────────────────────────────

export const classService = {
    async list(schoolId: string, academicYearId?: string, wingId?: string) {
        const where: any = {
            schoolWing: { schoolId },
        };

        if (academicYearId) where.academicYearId = academicYearId;
        if (wingId) where.schoolWingId = wingId;

        return prisma.class.findMany({
            where,
            orderBy: { orderIndex: "asc" },
            include: {
                sections: {
                    orderBy: { name: "asc" },
                    select: {
                        id: true,
                        name: true,
                        capacity: true,
                        _count: { select: { students: true } },
                    },
                },
                schoolWing: {
                    select: { id: true, wing: true, shift: true },
                },
            },
        });
    },

    async getById(schoolId: string, id: string) {
        const cls = await prisma.class.findFirst({
            where: {
                id,
                schoolWing: { schoolId },
            },
            include: {
                sections: {
                    orderBy: { name: "asc" },
                    select: {
                        id: true,
                        name: true,
                        capacity: true,
                        _count: { select: { students: true } },
                    },
                },
                schoolWing: {
                    select: { id: true, wing: true, shift: true },
                },
                academicYear: {
                    select: {
                        id: true,
                        name: true,
                        year: true,
                        isCurrent: true,
                    },
                },
            },
        });

        if (!cls) throw new Error("CLASS_NOT_FOUND");
        return cls;
    },

    async create(schoolId: string, body: CreateClassBody) {
        // Validate schoolWing belongs to school
        const wing = await prisma.schoolWing.findFirst({
            where: { id: body.schoolWingId, schoolId },
        });
        if (!wing) throw new Error("WING_NOT_FOUND");

        // Validate academicYear belongs to school
        const academicYear = await prisma.academicYear.findFirst({
            where: { id: body.academicYearId, schoolId },
        });
        if (!academicYear) throw new Error("ACADEMIC_YEAR_NOT_FOUND");

        // Check unique constraint — same wing + year + name
        const existing = await prisma.class.findUnique({
            where: {
                schoolWingId_academicYearId_name: {
                    schoolWingId: body.schoolWingId,
                    academicYearId: body.academicYearId,
                    name: body.name,
                },
            },
        });
        if (existing) throw new Error("CLASS_CONFLICT");

        return prisma.class.create({
            data: body,
            include: {
                sections: true,
                schoolWing: { select: { id: true, wing: true, shift: true } },
            },
        });
    },

    async update(schoolId: string, id: string, body: UpdateClassBody) {
        const cls = await prisma.class.findFirst({
            where: { id, schoolWing: { schoolId } },
        });
        if (!cls) throw new Error("CLASS_NOT_FOUND");

        // If name changes, check uniqueness
        if (body.name && body.name !== cls.name) {
            const existing = await prisma.class.findUnique({
                where: {
                    schoolWingId_academicYearId_name: {
                        schoolWingId: body.schoolWingId ?? cls.schoolWingId,
                        academicYearId:
                            body.academicYearId ?? cls.academicYearId,
                        name: body.name,
                    },
                },
            });
            if (existing) throw new Error("CLASS_CONFLICT");
        }

        return prisma.class.update({
            where: { id },
            data: body,
            include: {
                sections: true,
                schoolWing: { select: { id: true, wing: true, shift: true } },
            },
        });
    },

    async delete(schoolId: string, id: string) {
        const cls = await prisma.class.findFirst({
            where: { id, schoolWing: { schoolId } },
        });
        if (!cls) throw new Error("CLASS_NOT_FOUND");

        // Block delete if students exist in any section
        const studentCount = await prisma.student.count({
            where: { section: { classId: id } },
        });
        if (studentCount > 0) throw new Error("CLASS_HAS_STUDENTS");

        return prisma.class.delete({ where: { id } });
    },
};

// ─── Section Service ───────────────────────────────────────────

export const sectionService = {
    async list(schoolId: string, classId: string) {
        // Verify class belongs to school
        const cls = await prisma.class.findFirst({
            where: { id: classId, schoolWing: { schoolId } },
        });
        if (!cls) throw new Error("CLASS_NOT_FOUND");

        return prisma.section.findMany({
            where: { classId },
            orderBy: { name: "asc" },
            select: {
                id: true,
                classId: true,
                name: true,
                capacity: true,
                _count: { select: { students: true } },
            },
        });
    },

    async create(schoolId: string, classId: string, body: CreateSectionBody) {
        // Verify class belongs to school
        const cls = await prisma.class.findFirst({
            where: { id: classId, schoolWing: { schoolId } },
        });
        if (!cls) throw new Error("CLASS_NOT_FOUND");

        // Check name uniqueness within class
        const existing = await prisma.section.findUnique({
            where: { classId_name: { classId, name: body.name } },
        });
        if (existing) throw new Error("SECTION_CONFLICT");

        return prisma.section.create({
            data: { classId, ...body },
        });
    },

    async update(
        schoolId: string,
        classId: string,
        id: string,
        body: UpdateSectionBody,
    ) {
        // Verify class belongs to school
        const cls = await prisma.class.findFirst({
            where: { id: classId, schoolWing: { schoolId } },
        });
        if (!cls) throw new Error("CLASS_NOT_FOUND");

        const section = await prisma.section.findFirst({
            where: { id, classId },
        });
        if (!section) throw new Error("SECTION_NOT_FOUND");

        // Check name conflict on rename
        if (body.name && body.name !== section.name) {
            const existing = await prisma.section.findUnique({
                where: { classId_name: { classId, name: body.name } },
            });
            if (existing) throw new Error("SECTION_CONFLICT");
        }

        return prisma.section.update({
            where: { id },
            data: body,
        });
    },

    async delete(schoolId: string, classId: string, id: string) {
        // Verify class belongs to school
        const cls = await prisma.class.findFirst({
            where: { id: classId, schoolWing: { schoolId } },
        });
        if (!cls) throw new Error("CLASS_NOT_FOUND");

        const section = await prisma.section.findFirst({
            where: { id, classId },
        });
        if (!section) throw new Error("SECTION_NOT_FOUND");

        // Block delete if students are assigned
        const studentCount = await prisma.student.count({
            where: { sectionId: id },
        });
        if (studentCount > 0) throw new Error("SECTION_HAS_STUDENTS");

        return prisma.section.delete({ where: { id } });
    },
};
