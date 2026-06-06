/** @format */
import { Prisma } from "../../generated/prisma/browser";
import { prisma } from "../../lib/prisma";

import {
    CreateCircularInput,
    UpdateCircularInput,
    PublishCircularInput,
    ListCircularsQuery,
} from "./types";

// ─── Shared selects ──────────────────────────────────────────────

const circularSelect = {
    id: true,
    schoolId: true,
    circularNo: true,
    title: true,
    body: true,
    fileUrl: true,
    isPublished: true,
    publishedAt: true,
    createdBy: true,
    createdAt: true,
} as const;

// ══════════════════════════════════════════════════════════════
// CIRCULAR SERVICE
// ══════════════════════════════════════════════════════════════

export const circularService = {
    async list(schoolId: string, query: ListCircularsQuery) {
        const { page = 1, limit = 20, isPublished, search } = query;

        const skip = (page - 1) * limit;

        const where: Prisma.CircularWhereInput = { schoolId };

        if (isPublished !== undefined) where.isPublished = isPublished;
        if (search) {
            where.OR = [
                { title: { contains: search, mode: "insensitive" } },
                { circularNo: { contains: search, mode: "insensitive" } },
                { body: { contains: search, mode: "insensitive" } },
            ];
        }

        const [circulars, total] = await Promise.all([
            prisma.circular.findMany({
                where,
                skip,
                take: limit,
                select: circularSelect,
                orderBy: [{ isPublished: "asc" }, { createdAt: "desc" }],
            }),
            prisma.circular.count({ where }),
        ]);

        return {
            data: circulars,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    },

    async getById(schoolId: string, id: string) {
        const circular = await prisma.circular.findFirst({
            where: { id, schoolId },
            select: circularSelect,
        });

        if (!circular) throw new Error("CIRCULAR_NOT_FOUND");
        return circular;
    },

    async create(
        schoolId: string,
        createdBy: string,
        input: CreateCircularInput,
    ) {
        const publishedAt = input.isPublished ? new Date() : null;

        return prisma.circular.create({
            data: {
                schoolId,
                createdBy,
                publishedAt,
                ...input,
            },
            select: circularSelect,
        });
    },

    async update(schoolId: string, id: string, input: UpdateCircularInput) {
        const circular = await prisma.circular.findFirst({
            where: { id, schoolId },
        });
        if (!circular) throw new Error("CIRCULAR_NOT_FOUND");

        const publishedAt =
            input.isPublished && !circular.publishedAt
                ? new Date()
                : circular.publishedAt;

        return prisma.circular.update({
            where: { id },
            data: { ...input, publishedAt },
            select: circularSelect,
        });
    },

    async publish(schoolId: string, id: string, input: PublishCircularInput) {
        const circular = await prisma.circular.findFirst({
            where: { id, schoolId },
        });
        if (!circular) throw new Error("CIRCULAR_NOT_FOUND");

        if (!input.isPublished && circular.isPublished) {
            throw new Error("CIRCULAR_ALREADY_PUBLISHED");
        }

        const publishedAt =
            input.isPublished && !circular.publishedAt
                ? new Date()
                : circular.publishedAt;

        return prisma.circular.update({
            where: { id },
            data: { isPublished: input.isPublished, publishedAt },
            select: circularSelect,
        });
    },

    async delete(schoolId: string, id: string) {
        const circular = await prisma.circular.findFirst({
            where: { id, schoolId },
        });
        if (!circular) throw new Error("CIRCULAR_NOT_FOUND");

        if (circular.isPublished) throw new Error("CIRCULAR_ALREADY_PUBLISHED");

        await prisma.circular.delete({ where: { id } });
    },
};
