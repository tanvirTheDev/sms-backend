/** @format */

// ─── Circular ────────────────────────────────────────────────────

export interface CreateCircularInput {
    circularNo?: string;
    title: string;
    body: string;
    fileUrl?: string;
    isPublished?: boolean;
}

export interface UpdateCircularInput {
    circularNo?: string;
    title?: string;
    body?: string;
    fileUrl?: string;
    isPublished?: boolean;
}

export interface PublishCircularInput {
    isPublished: boolean;
}

export interface ListCircularsQuery {
    page?: number;
    limit?: number;
    isPublished?: boolean;
    search?: string;
}

export interface CircularResponse {
    id: string;
    schoolId: string;
    circularNo: string | null;
    title: string;
    body: string;
    fileUrl: string | null;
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
