/** @format */
import { prisma } from "../../lib/prisma";
import { CreateCampusBody, UpdateCampusBody } from "./types";

// ─── Campus Service ────────────────────────────────────────────

export const campusService = {
    async list(schoolId: string) {
        return prisma.campus.findMany({
            where: { schoolId },
            orderBy: [{ isMain: "desc" }, { createdAt: "asc" }],
        });
    },
    async create(schoolId: string, body: CreateCampusBody) {
        const school = await prisma.school.findUnique({
            where: { id: schoolId },
            select: { id: true },
        });
        if (!school) throw new Error("SCHOOL_NOT_FOUND");

        // Check for a duplicate campus name within this school
        const existing = await prisma.campus.findUnique({
            where: { schoolId_name: { schoolId, name: body.name } },
        });
        if (existing) throw new Error("CAMPUS_NAME_CONFLICT");

        return prisma.campus.create({
            data: { schoolId, ...body },
        });
    },

    async update(schoolId: string, campusId: string, body: UpdateCampusBody) {
        const campus = await prisma.campus.findFirst({
            where: { id: campusId, schoolId },
        });
        if (!campus) throw new Error("CAMPUS_NOT_FOUND");

        if (body.name && body.name !== campus.name) {
            const existing = await prisma.campus.findUnique({
                where: { schoolId_name: { schoolId, name: body.name } },
            });
            if (existing) throw new Error("CAMPUS_NAME_CONFLICT");
        }

        return prisma.campus.update({ where: { id: campusId }, data: body });
    },

    async delete(schoolId: string, campusId: string) {
        const campus = await prisma.campus.findFirst({
            where: { id: campusId, schoolId },
        });
        if (!campus) throw new Error("CAMPUS_NOT_FOUND");

        // Check if campus has wings
        const wingCount = await prisma.schoolWing.count({
            where: { campusId },
        });
        if (wingCount > 0) throw new Error("CAMPUS_HAS_WINGS");

        return prisma.campus.delete({ where: { id: campusId } });
    },
};
