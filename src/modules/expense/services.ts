/** @format */

import { Decimal } from "@prisma/client/runtime/client";
import { prisma } from "../../lib/prisma";
import type {
    CreateExpenseInput,
    UpdateExpenseInput,
    ListExpensesQuery,
    ExpenseSummaryQuery,
    ExpenseResponse,
    ExpenseSummaryResponse,
    PaginationMeta,
} from "./types";

// ─── Select ───────────────────────────────────────────────────

const expenseSelect = {
    id: true,
    schoolId: true,
    category: true,
    description: true,
    amount: true,
    date: true,
    paymentMethod: true,
    attachment: true,
    createdBy: true,
    createdAt: true,
} as const;

// ─── Helper ───────────────────────────────────────────────────

function toNumber(v: Decimal | number): number {
    return v instanceof Decimal ? v.toNumber() : Number(v);
}

function formatExpense(raw: any): ExpenseResponse {
    return { ...raw, amount: toNumber(raw.amount) };
}

// ─── Date range builder ───────────────────────────────────────

function buildDateRange(
    month?: number,
    year?: number,
    fromDate?: Date,
    toDate?: Date,
): { gte?: Date; lte?: Date } | undefined {
    // Explicit date range takes priority
    if (fromDate || toDate) {
        return {
            ...(fromDate && { gte: fromDate }),
            ...(toDate && { lte: toDate }),
        };
    }

    // Month + year filter
    if (year && month) {
        const start = new Date(year, month - 1, 1);
        const end = new Date(year, month, 0, 23, 59, 59, 999); // last day of month
        return { gte: start, lte: end };
    }

    // Year only
    if (year) {
        return {
            gte: new Date(year, 0, 1),
            lte: new Date(year, 11, 31, 23, 59, 59, 999),
        };
    }

    return undefined;
}

// ══════════════════════════════════════════════════════════════
// SERVICE METHODS
// ══════════════════════════════════════════════════════════════

export async function list(
    schoolId: string,
    query: ListExpensesQuery,
): Promise<{ data: ExpenseResponse[]; meta: PaginationMeta }> {
    const {
        page,
        limit,
        month,
        year,
        category,
        paymentMethod,
        fromDate,
        toDate,
    } = query;
    const skip = (page - 1) * limit;

    const dateRange = buildDateRange(month, year, fromDate, toDate);

    const where = {
        schoolId,
        ...(category && {
            category: { contains: category, mode: "insensitive" as const },
        }),
        ...(paymentMethod && { paymentMethod }),
        ...(dateRange && { date: dateRange }),
    };

    const [raw, total] = await prisma.$transaction([
        prisma.expense.findMany({
            where,
            select: expenseSelect,
            orderBy: { date: "desc" },
            skip,
            take: limit,
        }),
        prisma.expense.count({ where }),
    ]);

    return {
        data: raw.map(formatExpense),
        meta: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        },
    };
}

export async function getById(
    schoolId: string,
    id: string,
): Promise<ExpenseResponse> {
    const expense = await prisma.expense.findFirst({
        where: { id, schoolId },
        select: expenseSelect,
    });

    if (!expense) throw "EXPENSE_NOT_FOUND";

    return formatExpense(expense);
}

export async function create(
    schoolId: string,
    createdBy: string,
    input: CreateExpenseInput,
): Promise<ExpenseResponse> {
    // Verify school exists
    const school = await prisma.school.findUnique({ where: { id: schoolId } });
    if (!school) throw "SCHOOL_NOT_FOUND";

    const raw = await prisma.expense.create({
        data: {
            schoolId,
            createdBy,
            category: input.category,
            description: input.description,
            amount: input.amount,
            date: input.date,
            paymentMethod: input.paymentMethod ?? null,
            attachment: input.attachment ?? null,
        },
        select: expenseSelect,
    });

    return formatExpense(raw);
}

export async function update(
    schoolId: string,
    id: string,
    input: UpdateExpenseInput,
): Promise<ExpenseResponse> {
    const existing = await prisma.expense.findFirst({
        where: { id, schoolId },
    });
    if (!existing) throw "EXPENSE_NOT_FOUND";

    const raw = await prisma.expense.update({
        where: { id },
        data: {
            ...(input.category !== undefined && { category: input.category }),
            ...(input.description !== undefined && {
                description: input.description,
            }),
            ...(input.amount !== undefined && { amount: input.amount }),
            ...(input.date !== undefined && { date: input.date }),
            ...(input.paymentMethod !== undefined && {
                paymentMethod: input.paymentMethod,
            }),
            ...(input.attachment !== undefined && {
                attachment: input.attachment,
            }),
        },
        select: expenseSelect,
    });

    return formatExpense(raw);
}

export async function remove(schoolId: string, id: string): Promise<void> {
    const existing = await prisma.expense.findFirst({
        where: { id, schoolId },
    });
    if (!existing) throw "EXPENSE_NOT_FOUND";

    await prisma.expense.delete({ where: { id } });
}

export async function summary(
    schoolId: string,
    query: ExpenseSummaryQuery,
): Promise<ExpenseSummaryResponse> {
    const { month, year, fromDate, toDate } = query;

    const dateRange = buildDateRange(month, year, fromDate, toDate);

    const where = {
        schoolId,
        ...(dateRange && { date: dateRange }),
    };

    // Run all aggregations in parallel
    const [totals, byCategory, byPaymentMethod] = await Promise.all([
        // Overall total
        prisma.expense.aggregate({
            where,
            _sum: { amount: true },
            _count: { id: true },
        }),

        // Grouped by category
        prisma.expense.groupBy({
            by: ["category"],
            where,
            _sum: { amount: true },
            _count: { id: true },
            orderBy: { _sum: { amount: "desc" } },
        }),

        // Grouped by payment method
        prisma.expense.groupBy({
            by: ["paymentMethod"],
            where,
            _sum: { amount: true },
            _count: { id: true },
            orderBy: { _sum: { amount: "desc" } },
        }),
    ]);

    return {
        totalAmount: toNumber(totals._sum.amount ?? 0),
        totalCount: totals._count.id,
        byCategory: byCategory.map((r) => ({
            category: r.category,
            total: toNumber(r._sum.amount ?? 0),
            count: r._count.id,
        })),
        byPaymentMethod: byPaymentMethod.map((r) => ({
            method: r.paymentMethod,
            total: toNumber(r._sum.amount ?? 0),
            count: r._count.id,
        })),
    };
}
