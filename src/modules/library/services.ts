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

// ─── Library settings ────────────────────────────────────────────
// Mirrors the pattern in attendance.service.ts: one settings read
// per call, with safe fallbacks matching the Prisma @default values
// so a missing SchoolSettings row never breaks the flow.

async function getLibrarySettings(schoolId: string) {
    const settings = await prisma.schoolSettings.findUnique({
        where: { schoolId },
        select: {
            libraryEnabled: true,
            maxBooksPerStudent: true,
            maxIssueDays: true,
            libraryFinePerDay: true,
        },
    });

    return {
        libraryEnabled: settings?.libraryEnabled ?? true,
        maxBooksPerStudent: settings?.maxBooksPerStudent ?? 2,
        maxIssueDays: settings?.maxIssueDays ?? 14,
        libraryFinePerDay:
            settings?.libraryFinePerDay ?? new Prisma.Decimal(2.0),
    };
}

function daysBetween(from: Date, to: Date): number {
    const ms = to.setHours(0, 0, 0, 0) - new Date(from).setHours(0, 0, 0, 0);
    return Math.floor(ms / (1000 * 60 * 60 * 24));
}

// ══════════════════════════════════════════════════════════════
// LIBRARY BOOK SERVICE
// ══════════════════════════════════════════════════════════════
// Catalog management (create/update/delete books) is intentionally
// NOT gated by libraryEnabled — admins need to be able to build out
// the catalog before flipping the module on. libraryEnabled only
// gates the borrowing flow, in libraryIssueService below.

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

        if (input.isbn && input.isbn !== book.isbn) {
            const existing = await prisma.libraryBook.findUnique({
                where: { schoolId_isbn: { schoolId, isbn: input.isbn } },
            });
            if (existing) throw new Error("ISBN_CONFLICT");
        }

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

    // ── 12. Library config ──────────────────────────────────────
    // libraryEnabled gates the whole borrowing flow. maxBooksPerStudent
    // caps concurrent active issues. dueDate now derives from
    // maxIssueDays by default rather than trusting client input — if
    // the caller does pass a dueDate (e.g. a librarian override), it's
    // still validated against the configured ceiling.
    async create(schoolId: string, input: CreateLibraryIssueInput) {
        const { bookId, studentId } = input;

        const settings = await getLibrarySettings(schoolId);
        if (!settings.libraryEnabled) throw new Error("LIBRARY_DISABLED");

        const book = await prisma.libraryBook.findFirst({
            where: { id: bookId, schoolId },
        });
        if (!book) throw new Error("BOOK_NOT_FOUND");

        const student = await prisma.student.findFirst({
            where: { id: studentId, schoolId },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        if (book.availableCopies <= 0) throw new Error("BOOK_NOT_AVAILABLE");

        const activeIssues = await prisma.libraryIssue.count({
            where: { studentId, returnedAt: null },
        });
        if (activeIssues >= settings.maxBooksPerStudent) {
            throw new Error("BOOK_LIMIT_REACHED");
        }

        const issuedAt = new Date();
        const maxDueDate = new Date(issuedAt);
        maxDueDate.setDate(maxDueDate.getDate() + settings.maxIssueDays);

        let dueDate: Date;
        if (input.dueDate) {
            if (input.dueDate <= issuedAt) throw new Error("INVALID_DUE_DATE");
            if (input.dueDate > maxDueDate) {
                throw new Error("DUE_DATE_EXCEEDS_MAX_ISSUE_DAYS");
            }
            dueDate = input.dueDate;
        } else {
            dueDate = maxDueDate;
        }

        const existingActive = await prisma.libraryIssue.findFirst({
            where: { bookId, studentId, returnedAt: null },
        });
        if (existingActive) throw new Error("ISSUE_ALREADY_ACTIVE");

        const [issue] = await prisma.$transaction([
            prisma.libraryIssue.create({
                data: { bookId, studentId, issuedAt, dueDate },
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

    // ── 12. Library config ──────────────────────────────────────
    // Fine is now computed from libraryFinePerDay × overdue days
    // rather than trusting a client-supplied `fine` value. A caller
    // can still pass `input.fine` to override (e.g. admin waiver/
    // manual adjustment), but the default path is auto-calculated.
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

        const settings = await getLibrarySettings(schoolId);
        const returnedAt = new Date();

        const overdueDays = Math.max(0, daysBetween(issue.dueDate, returnedAt));
        const calculatedFine = new Prisma.Decimal(overdueDays).times(
            settings.libraryFinePerDay,
        );

        const fine =
            input.fine !== undefined
                ? new Prisma.Decimal(input.fine)
                : calculatedFine;

        const { book } = issue;
        const newAvailable = book.availableCopies + 1;

        const [updated] = await prisma.$transaction([
            prisma.libraryIssue.update({
                where: { id },
                data: {
                    returnedAt,
                    fine,
                    finePaid: input.finePaid ?? false,
                },
                select: issueSelect,
            }),
            prisma.libraryBook.update({
                where: { id: book.id },
                data: {
                    availableCopies: { increment: 1 },
                    ...(book.status === "ISSUED" &&
                        newAvailable > 0 && { status: "AVAILABLE" }),
                },
            }),
        ]);

        return { ...updated, fine: Number(updated.fine), overdueDays };
    },
};
