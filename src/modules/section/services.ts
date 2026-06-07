/** @format */

import { prisma } from "../../lib/prisma";
import {
    CreateClassBody,
    UpdateClassBody,
    CreateSectionBody,
    UpdateSectionBody,
} from "./schema";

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
