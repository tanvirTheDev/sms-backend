/** @format */

import { Prisma } from "../../generated/prisma/client";
import { prisma } from "../../lib/prisma";
import {
    CreateLibraryBookInput,
    UpdateLibraryBookInput,
    ListLibraryBooksQuery,
    CreateLibraryIssueInput,
    ReturnLibraryIssueInput,
    ListLibraryIssuesQuery,
} from "./types";

// ─── Shared selects ──────────────────────────────────────────────

const bookSelect = {
    id: true,
    schoolId: true,
    title: true,
    author: true,
    isbn: true,
    category: true,
    totalCopies: true,
    availableCopies: true,
    status: true,
    createdAt: true,
} as const;

const issueSelect = {
    id: true,
    bookId: true,
    studentId: true,
    issuedAt: true,
    dueDate: true,
    returnedAt: true,
    fine: true,
    finePaid: true,
} as const;

// ══════════════════════════════════════════════════════════════
// LIBRARY BOOK SERVICE
// ══════════════════════════════════════════════════════════════

export const libraryBookService = {
    async list(schoolId: string, query: ListLibraryBooksQuery) {
        const { page = 1, limit = 20, search, category, status } = query;
        const skip = (page - 1) * limit;

        const where: Prisma.LibraryBookWhereInput = { schoolId };

        if (category)
            where.category = { contains: category, mode: "insensitive" };
        if (status) where.status = status;
        if (search) {
            where.OR = [
                { title: { contains: search, mode: "insensitive" } },
                { author: { contains: search, mode: "insensitive" } },
                { isbn: { contains: search, mode: "insensitive" } },
            ];
        }

        const [books, total] = await Promise.all([
            prisma.libraryBook.findMany({
                where,
                skip,
                take: limit,
                select: bookSelect,
                orderBy: { createdAt: "desc" },
            }),
            prisma.libraryBook.count({ where }),
        ]);

        return {
            data: books,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    },

    async getById(schoolId: string, id: string) {
        const book = await prisma.libraryBook.findFirst({
            where: { id, schoolId },
            select: {
                ...bookSelect,
                _count: {
                    select: {
                        issues: { where: { returnedAt: null } },
                    },
                },
            },
        });

        if (!book) throw new Error("BOOK_NOT_FOUND");
        return book;
    },

    async create(schoolId: string, input: CreateLibraryBookInput) {
        const totalCopies = input.totalCopies ?? 1;
        const availableCopies = input.availableCopies ?? totalCopies;

        // Enforce uniqueness on (schoolId, isbn) when isbn is provided
        if (input.isbn) {
            const existing = await prisma.libraryBook.findUnique({
                where: { schoolId_isbn: { schoolId, isbn: input.isbn } },
            });
            if (existing) throw new Error("ISBN_CONFLICT");
        }

        return prisma.libraryBook.create({
            data: {
                schoolId,
                title: input.title,
                author: input.author,
                isbn: input.isbn,
                category: input.category,
                totalCopies,
                availableCopies,
                status: availableCopies > 0 ? "AVAILABLE" : "ISSUED",
            },
            select: bookSelect,
        });
    },

    async update(schoolId: string, id: string, input: UpdateLibraryBookInput) {
        const book = await prisma.libraryBook.findFirst({
            where: { id, schoolId },
        });
        if (!book) throw new Error("BOOK_NOT_FOUND");

        // If isbn is changing, check uniqueness
        if (input.isbn && input.isbn !== book.isbn) {
            const existing = await prisma.libraryBook.findUnique({
                where: { schoolId_isbn: { schoolId, isbn: input.isbn } },
            });
            if (existing) throw new Error("ISBN_CONFLICT");
        }

        // Validate totalCopies/availableCopies consistency against current values
        const newTotal = input.totalCopies ?? book.totalCopies;
        const newAvailable = input.availableCopies ?? book.availableCopies;
        if (newAvailable > newTotal) {
            throw new Error("AVAILABLE_EXCEEDS_TOTAL");
        }

        return prisma.libraryBook.update({
            where: { id },
            data: input,
            select: bookSelect,
        });
    },

    async delete(schoolId: string, id: string) {
        const book = await prisma.libraryBook.findFirst({
            where: { id, schoolId },
        });
        if (!book) throw new Error("BOOK_NOT_FOUND");

        // Guard: cannot delete a book that still has unreturned issues
        const activeIssues = await prisma.libraryIssue.count({
            where: { bookId: id, returnedAt: null },
        });
        if (activeIssues > 0) throw new Error("BOOK_HAS_ACTIVE_ISSUES");

        await prisma.libraryBook.delete({ where: { id } });
    },
};

// ══════════════════════════════════════════════════════════════
// LIBRARY ISSUE SERVICE
// ══════════════════════════════════════════════════════════════

export const libraryIssueService = {
    async list(schoolId: string, query: ListLibraryIssuesQuery) {
        const {
            page = 1,
            limit = 20,
            studentId,
            bookId,
            isOverdue,
            finePaid,
            isReturned,
        } = query;

        const skip = (page - 1) * limit;

        const where: Prisma.LibraryIssueWhereInput = {
            book: { schoolId },
        };

        if (studentId) where.studentId = studentId;
        if (bookId) where.bookId = bookId;
        if (finePaid !== undefined) where.finePaid = finePaid;

        if (isReturned !== undefined) {
            where.returnedAt = isReturned ? { not: null } : null;
        }

        if (isOverdue) {
            // Overdue = not returned and dueDate has passed
            where.returnedAt = null;
            where.dueDate = { lt: new Date() };
        }

        const [issues, total] = await Promise.all([
            prisma.libraryIssue.findMany({
                where,
                skip,
                take: limit,
                select: {
                    ...issueSelect,
                    book: { select: { id: true, title: true, isbn: true } },
                    student: {
                        select: { id: true, name: true, studentId: true },
                    },
                },
                orderBy: { issuedAt: "desc" },
            }),
            prisma.libraryIssue.count({ where }),
        ]);

        return {
            data: issues.map((i) => ({ ...i, fine: Number(i.fine) })),
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    },

    async getById(schoolId: string, id: string) {
        const issue = await prisma.libraryIssue.findFirst({
            where: { id, book: { schoolId } },
            select: {
                ...issueSelect,
                book: { select: { id: true, title: true, isbn: true } },
                student: {
                    select: { id: true, name: true, studentId: true },
                },
            },
        });

        if (!issue) throw new Error("ISSUE_NOT_FOUND");
        return { ...issue, fine: Number(issue.fine) };
    },

    async create(schoolId: string, input: CreateLibraryIssueInput) {
        const { bookId, studentId, dueDate } = input;

        const book = await prisma.libraryBook.findFirst({
            where: { id: bookId, schoolId },
        });
        if (!book) throw new Error("BOOK_NOT_FOUND");

        const student = await prisma.student.findFirst({
            where: { id: studentId, schoolId },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        if (book.availableCopies <= 0) throw new Error("BOOK_NOT_AVAILABLE");

        if (dueDate <= new Date()) {
            throw new Error("INVALID_DUE_DATE");
        }

        // Prevent issuing the same book to the same student twice
        // while they still have an unreturned copy
        const existingActive = await prisma.libraryIssue.findFirst({
            where: { bookId, studentId, returnedAt: null },
        });
        if (existingActive) throw new Error("ISSUE_ALREADY_ACTIVE");

        const [issue] = await prisma.$transaction([
            prisma.libraryIssue.create({
                data: { bookId, studentId, dueDate },
                select: issueSelect,
            }),
            prisma.libraryBook.update({
                where: { id: bookId },
                data: {
                    availableCopies: { decrement: 1 },
                    ...(book.availableCopies - 1 <= 0 && { status: "ISSUED" }),
                },
            }),
        ]);

        return { ...issue, fine: Number(issue.fine) };
    },

    async returnBook(
        schoolId: string,
        id: string,
        input: ReturnLibraryIssueInput,
    ) {
        const issue = await prisma.libraryIssue.findFirst({
            where: { id, book: { schoolId } },
            include: { book: true },
        });
        if (!issue) throw new Error("ISSUE_NOT_FOUND");
        if (issue.returnedAt) throw new Error("ISSUE_ALREADY_RETURNED");

        const { book } = issue;
        const newAvailable = book.availableCopies + 1;

        const [updated] = await prisma.$transaction([
            prisma.libraryIssue.update({
                where: { id },
                data: {
                    returnedAt: new Date(),
                    fine: input.fine,
                    finePaid: input.finePaid ?? false,
                },
                select: issueSelect,
            }),
            prisma.libraryBook.update({
                where: { id: book.id },
                data: {
                    availableCopies: { increment: 1 },
                    // Restore AVAILABLE status only if the book wasn't
                    // marked LOST / DAMAGED / WITHDRAWN in the meantime
                    ...(book.status === "ISSUED" &&
                        newAvailable > 0 && { status: "AVAILABLE" }),
                },
            }),
        ]);

        return { ...updated, fine: Number(updated.fine) };
    },
};
