/** @format */

import { BookStatus } from "../../generated/prisma/enums";

// ─── Library Book ────────────────────────────────────────────────

export interface CreateLibraryBookInput {
    title: string;
    author?: string;
    isbn?: string;
    category?: string;
    totalCopies?: number;
    availableCopies?: number;
}

export interface UpdateLibraryBookInput {
    title?: string;
    author?: string;
    isbn?: string;
    category?: string;
    totalCopies?: number;
    availableCopies?: number;
    status?: BookStatus;
}

export interface ListLibraryBooksQuery {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    status?: BookStatus;
}

export interface LibraryBookResponse {
    id: string;
    schoolId: string;
    title: string;
    author: string | null;
    isbn: string | null;
    category: string | null;
    totalCopies: number;
    availableCopies: number;
    status: BookStatus;
    createdAt: Date;
}

// ─── Library Issue ───────────────────────────────────────────────

export interface CreateLibraryIssueInput {
    bookId: string;
    studentId: string;
    dueDate: Date;
}

export interface ReturnLibraryIssueInput {
    fine: number;
    finePaid?: boolean;
}

export interface ListLibraryIssuesQuery {
    page?: number;
    limit?: number;
    studentId?: string;
    bookId?: string;
    isOverdue?: boolean;
    finePaid?: boolean;
    isReturned?: boolean;
}

export interface LibraryIssueResponse {
    id: string;
    bookId: string;
    studentId: string;
    issuedAt: Date;
    dueDate: Date;
    returnedAt: Date | null;
    fine: number;
    finePaid: boolean;
}

// ─── Pagination ──────────────────────────────────────────────────

export interface PaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}
