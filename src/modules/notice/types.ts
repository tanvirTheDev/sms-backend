/** @format */

import { NoticeTarget, Wing } from "../../generated/prisma/enums";

// ─── Notice ──────────────────────────────────────────────────────

export interface CreateNoticeInput {
    title: string;
    body: string;
    target?: NoticeTarget;
    wingTarget?: Wing;
    classId?: string;
    sectionId?: string;
    isPublished?: boolean;
}

export interface UpdateNoticeInput {
    title?: string;
    body?: string;
    target?: NoticeTarget;
    wingTarget?: Wing;
    classId?: string;
    sectionId?: string;
    isPublished?: boolean;
}

export interface PublishNoticeInput {
    isPublished: boolean;
}

export interface ListNoticesQuery {
    page?: number;
    limit?: number;
    target?: NoticeTarget;
    isPublished?: boolean;
    wingTarget?: Wing;
    classId?: string;
    sectionId?: string;
    search?: string;
}

export interface NoticeResponse {
    id: string;
    schoolId: string;
    title: string;
    body: string;
    target: NoticeTarget;
    wingTarget: Wing | null;
    classId: string | null;
    sectionId: string | null;
    isPublished: boolean;
    publishedAt: Date | null;
    createdBy: string;
    createdAt: Date;
}

// ─── Pagination ──────────────────────────────────────────────────

export interface PaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}
