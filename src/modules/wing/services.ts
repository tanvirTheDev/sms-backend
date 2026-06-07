/** @format */

import { prisma } from "../../lib/prisma";
import { CreateWingBody, UpdateWingBody } from "./types";

// ─── Wing Service ──────────────────────────────────────────────

export const wingService = {
    async list(schoolId: string) {
        return prisma.schoolWing.findMany({
            where: { schoolId },
            include: { campus: { select: { id: true, name: true } } },
            orderBy: { createdAt: "asc" },
        });
    },

    async create(schoolId: string, body: CreateWingBody) {
        // Validate campus belongs to school
        if (body.campusId) {
            const campus = await prisma.campus.findFirst({
                where: { id: body.campusId, schoolId },
            });
            if (!campus) throw new Error("CAMPUS_NOT_FOUND");
        }

        const existing = await prisma.schoolWing.findUnique({
            where: {
                schoolId_wing_campusId_shift: {
                    schoolId,
                    wing: body.wing,
                    campusId: body.campusId ?? null,
                    shift: body.shift ?? null,
                },
            },
        });
        if (existing) throw new Error("WING_CONFLICT");

        return prisma.schoolWing.create({
            data: { schoolId, ...body },
        });
    },

    async update(schoolId: string, wingId: string, body: UpdateWingBody) {
        const wing = await prisma.schoolWing.findFirst({
            where: { id: wingId, schoolId },
        });
        if (!wing) throw new Error("WING_NOT_FOUND");

        return prisma.schoolWing.update({ where: { id: wingId }, data: body });
    },
};
