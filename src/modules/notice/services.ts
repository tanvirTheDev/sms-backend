/** @format */
import { Prisma } from "../../generated/prisma/browser";
import { prisma } from "../../lib/prisma";
import {
    CreateNoticeInput,
    UpdateNoticeInput,
    PublishNoticeInput,
    ListNoticesQuery,
} from "./types";

// ─── Shared selects ──────────────────────────────────────────────

const noticeSelect = {
    id: true,
    schoolId: true,
    title: true,
    body: true,
    target: true,
    wingTarget: true,
    classId: true,
    sectionId: true,
    isPublished: true,
    publishedAt: true,
    createdBy: true,
    createdAt: true,
} as const;

// ══════════════════════════════════════════════════════════════
// NOTICE SERVICE
// ══════════════════════════════════════════════════════════════

export const noticeService = {
    async list(schoolId: string, query: ListNoticesQuery) {
        const {
            page = 1,
            limit = 20,
            target,
            isPublished,
            wingTarget,
            classId,
            sectionId,
            search,
        } = query;

        const skip = (page - 1) * limit;

        const where: Prisma.NoticeWhereInput = { schoolId };

        if (target) where.target = target;
        if (isPublished !== undefined) where.isPublished = isPublished;
        if (wingTarget) where.wingTarget = wingTarget;
        if (classId) where.classId = classId;
        if (sectionId) where.sectionId = sectionId;
        if (search) {
            where.OR = [
                { title: { contains: search, mode: "insensitive" } },
                { body: { contains: search, mode: "insensitive" } },
            ];
        }

        const [notices, total] = await Promise.all([
            prisma.notice.findMany({
                where,
                skip,
                take: limit,
                select: {
                    ...noticeSelect,
                    class: { select: { id: true, name: true } },
                    section: { select: { id: true, name: true } },
                },
                orderBy: [{ isPublished: "asc" }, { createdAt: "desc" }],
            }),
            prisma.notice.count({ where }),
        ]);

        return {
            data: notices,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    },

    async getById(schoolId: string, id: string) {
        const notice = await prisma.notice.findFirst({
            where: { id, schoolId },
            select: {
                ...noticeSelect,
                class: { select: { id: true, name: true } },
                section: { select: { id: true, name: true } },
            },
        });

        if (!notice) throw new Error("NOTICE_NOT_FOUND");
        return notice;
    },

    async create(
        schoolId: string,
        createdBy: string,
        input: CreateNoticeInput,
    ) {
        // Validate classId belongs to school when provided
        if (input.classId) {
            const cls = await prisma.class.findFirst({
                where: { id: input.classId, schoolWing: { schoolId } },
            });
            if (!cls) throw new Error("CLASS_NOT_FOUND");
        }

        // Validate sectionId belongs to school when provided
        if (input.sectionId) {
            const section = await prisma.section.findFirst({
                where: {
                    id: input.sectionId,
                    class: { schoolWing: { schoolId } },
                },
            });
            if (!section) throw new Error("SECTION_NOT_FOUND");
        }

        const publishedAt = input.isPublished ? new Date() : null;

        return prisma.notice.create({
            data: {
                schoolId,
                createdBy,
                publishedAt,
                ...input,
            },
            select: noticeSelect,
        });
    },

    async update(schoolId: string, id: string, input: UpdateNoticeInput) {
        const notice = await prisma.notice.findFirst({
            where: { id, schoolId },
        });
        if (!notice) throw new Error("NOTICE_NOT_FOUND");

        // Cannot update a published notice's body/target without republishing
        // (allowed — just stamp a new publishedAt if already published)

        if (input.classId && input.classId !== notice.classId) {
            const cls = await prisma.class.findFirst({
                where: { id: input.classId, schoolWing: { schoolId } },
            });
            if (!cls) throw new Error("CLASS_NOT_FOUND");
        }

        if (input.sectionId && input.sectionId !== notice.sectionId) {
            const section = await prisma.section.findFirst({
                where: {
                    id: input.sectionId,
                    class: { schoolWing: { schoolId } },
                },
            });
            if (!section) throw new Error("SECTION_NOT_FOUND");
        }

        // Stamp publishedAt if being published for the first time
        const publishedAt =
            input.isPublished && !notice.publishedAt
                ? new Date()
                : notice.publishedAt;

        return prisma.notice.update({
            where: { id },
            data: { ...input, publishedAt },
            select: noticeSelect,
        });
    },

    async publish(schoolId: string, id: string, input: PublishNoticeInput) {
        const notice = await prisma.notice.findFirst({
            where: { id, schoolId },
        });
        if (!notice) throw new Error("NOTICE_NOT_FOUND");

        // Cannot unpublish if already published — that would confuse recipients
        if (!input.isPublished && notice.isPublished) {
            throw new Error("NOTICE_ALREADY_PUBLISHED");
        }

        const publishedAt =
            input.isPublished && !notice.publishedAt
                ? new Date()
                : notice.publishedAt;

        return prisma.notice.update({
            where: { id },
            data: { isPublished: input.isPublished, publishedAt },
            select: noticeSelect,
        });
    },

    async delete(schoolId: string, id: string) {
        const notice = await prisma.notice.findFirst({
            where: { id, schoolId },
        });
        if (!notice) throw new Error("NOTICE_NOT_FOUND");

        // Prevent deleting a published notice — must unpublish first
        if (notice.isPublished) throw new Error("NOTICE_ALREADY_PUBLISHED");

        await prisma.notice.delete({ where: { id } });
    },
};
