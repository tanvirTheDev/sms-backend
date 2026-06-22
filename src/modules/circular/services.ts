/** @format */

import { prisma } from "../../lib/prisma";
import type {
    CreateCircularInput,
    UpdateCircularInput,
    ListCircularQuery,
} from "./schema";

// ─── Select shape ─────────────────────────────────────────────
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

const NOT_FOUND_ERRORS = new Set(["CIRCULAR_NOT_FOUND"]);
const BAD_REQUEST_ERRORS = new Set([
    "INVALID_FILE_TYPE",
    "FILE_TOO_LARGE",
    "CANNOT_UNPUBLISH", // optional business rule
]);

export { NOT_FOUND_ERRORS, BAD_REQUEST_ERRORS };

// ─── Create ───────────────────────────────────────────────────
export async function create(
    schoolId: string,
    createdBy: string,
    input: CreateCircularInput & { fileUrl?: string },
) {
    const { isPublished, ...rest } = input;
    const publishedAt = isPublished ? new Date() : null;

    return prisma.circular.create({
        data: {
            schoolId,
            createdBy,
            publishedAt,
            isPublished: isPublished ?? false,
            ...rest,
        },
        select: circularSelect,
    });
}

// ─── List ─────────────────────────────────────────────────────
export async function list(schoolId: string, query: ListCircularQuery) {
    const { isPublished, search, page, limit } = query;
    const skip = (page - 1) * limit;

    const where = {
        schoolId,
        ...(isPublished !== undefined && { isPublished }),
        ...(search && {
            OR: [
                { title: { contains: search, mode: "insensitive" as const } },
                {
                    circularNo: {
                        contains: search,
                        mode: "insensitive" as const,
                    },
                },
            ],
        }),
    };

    const [data, total] = await prisma.$transaction([
        prisma.circular.findMany({
            where,
            select: circularSelect,
            orderBy: { createdAt: "desc" },
            skip,
            take: limit,
        }),
        prisma.circular.count({ where }),
    ]);

    return {
        data,
        meta: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        },
    };
}

// ─── Get by ID ────────────────────────────────────────────────
export async function getById(schoolId: string, id: string) {
    const circular = await prisma.circular.findFirst({
        where: { id, schoolId },
        select: circularSelect,
    });

    if (!circular) throw "CIRCULAR_NOT_FOUND";
    return circular;
}

// ─── Update ───────────────────────────────────────────────────
export async function update(
    schoolId: string,
    id: string,
    input: UpdateCircularInput & { fileUrl?: string },
) {
    const existing = await prisma.circular.findFirst({
        where: { id, schoolId },
    });
    if (!existing) throw "CIRCULAR_NOT_FOUND";

    const { isPublished, ...rest } = input;

    // Compute publishedAt only when flipping to published
    let publishedAt = existing.publishedAt;
    if (isPublished === true && !existing.isPublished) {
        publishedAt = new Date();
    } else if (isPublished === false) {
        publishedAt = null;
    }

    return prisma.circular.update({
        where: { id },
        data: {
            ...rest,
            ...(isPublished !== undefined && { isPublished, publishedAt }),
        },
        select: circularSelect,
    });
}

// ─── Publish / Unpublish ──────────────────────────────────────
export async function setPublished(
    schoolId: string,
    id: string,
    isPublished: boolean,
) {
    const existing = await prisma.circular.findFirst({
        where: { id, schoolId },
    });
    if (!existing) throw "CIRCULAR_NOT_FOUND";

    return prisma.circular.update({
        where: { id },
        data: {
            isPublished,
            publishedAt: isPublished
                ? (existing.publishedAt ?? new Date()) // preserve original publish date
                : null,
        },
        select: circularSelect,
    });
}

// ─── Delete ───────────────────────────────────────────────────
export async function remove(schoolId: string, id: string) {
    const existing = await prisma.circular.findFirst({
        where: { id, schoolId },
    });
    if (!existing) throw "CIRCULAR_NOT_FOUND";

    return prisma.circular.delete({ where: { id } });
}
