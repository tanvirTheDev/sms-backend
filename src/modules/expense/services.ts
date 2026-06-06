/** @format */
import { Prisma } from "../../generated/prisma/browser";
import { prisma } from "../../lib/prisma";
import {
    CreateExpenseInput,
    UpdateExpenseInput,
    ListExpensesQuery,
} from "./types";

// ─── Shared select ───────────────────────────────────────────────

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

// ══════════════════════════════════════════════════════════════
// EXPENSE SERVICE
// ══════════════════════════════════════════════════════════════

export const expenseService = {
    async list(schoolId: string, query: ListExpensesQuery) {
        const {
            page = 1,
            limit = 20,
            month,
            year,
            category,
            paymentMethod,
            fromDate,
            toDate,
        } = query;

        const skip = (page - 1) * limit;

        const where: Prisma.ExpenseWhereInput = { schoolId };

        // Category filter — case-insensitive contains
        if (category) {
            where.category = { contains: category, mode: "insensitive" };
        }

        if (paymentMethod) {
            where.paymentMethod = paymentMethod;
        }

        // Date range: explicit fromDate/toDate take precedence over month/year
        if (fromDate || toDate) {
            where.date = {
                ...(fromDate && { gte: fromDate }),
                ...(toDate && { lte: toDate }),
            };
        } else if (month && year) {
            where.date = {
                gte: new Date(year, month - 1, 1),
                lt: new Date(year, month, 1),
            };
        } else if (year) {
            where.date = {
                gte: new Date(year, 0, 1),
                lt: new Date(year + 1, 0, 1),
            };
        }

        const [expenses, total] = await Promise.all([
            prisma.expense.findMany({
                where,
                skip,
                take: limit,
                select: expenseSelect,
                orderBy: { date: "desc" },
            }),
            prisma.expense.count({ where }),
        ]);

        return {
            data: expenses,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    },

    async getById(schoolId: string, id: string) {
        const expense = await prisma.expense.findFirst({
            where: { id, schoolId },
            select: expenseSelect,
        });

        if (!expense) throw new Error("EXPENSE_NOT_FOUND");
        return expense;
    },

    async create(
        schoolId: string,
        createdBy: string,
        input: CreateExpenseInput,
    ) {
        // Verify school exists
        const school = await prisma.school.findUnique({
            where: { id: schoolId },
        });
        if (!school) throw new Error("SCHOOL_NOT_FOUND");

        return prisma.expense.create({
            data: {
                schoolId,
                createdBy,
                ...input,
            },
            select: expenseSelect,
        });
    },

    async update(schoolId: string, id: string, input: UpdateExpenseInput) {
        const expense = await prisma.expense.findFirst({
            where: { id, schoolId },
        });
        if (!expense) throw new Error("EXPENSE_NOT_FOUND");

        return prisma.expense.update({
            where: { id },
            data: input,
            select: expenseSelect,
        });
    },

    async delete(schoolId: string, id: string) {
        const expense = await prisma.expense.findFirst({
            where: { id, schoolId },
        });
        if (!expense) throw new Error("EXPENSE_NOT_FOUND");

        await prisma.expense.delete({ where: { id } });
    },

    async summary(
        schoolId: string,
        query: {
            month?: number;
            year?: number;
            fromDate?: Date;
            toDate?: Date;
        },
    ) {
        const { month, year, fromDate, toDate } = query;

        const where: Prisma.ExpenseWhereInput = { schoolId };

        if (fromDate || toDate) {
            where.date = {
                ...(fromDate && { gte: fromDate }),
                ...(toDate && { lte: toDate }),
            };
        } else if (month && year) {
            where.date = {
                gte: new Date(year, month - 1, 1),
                lt: new Date(year, month, 1),
            };
        } else if (year) {
            where.date = {
                gte: new Date(year, 0, 1),
                lt: new Date(year + 1, 0, 1),
            };
        }

        // Group by category
        const byCategory = await prisma.expense.groupBy({
            by: ["category"],
            where,
            _sum: { amount: true },
            _count: { id: true },
            orderBy: { _sum: { amount: "desc" } },
        });

        // Group by paymentMethod
        const byPaymentMethod = await prisma.expense.groupBy({
            by: ["paymentMethod"],
            where,
            _sum: { amount: true },
            orderBy: { _sum: { amount: "desc" } },
        });

        // Total
        const aggregate = await prisma.expense.aggregate({
            where,
            _sum: { amount: true },
            _count: { id: true },
        });

        return {
            totalAmount: Number(aggregate._sum.amount ?? 0),
            totalCount: aggregate._count.id,
            byCategory: byCategory.map((r) => ({
                category: r.category,
                total: Number(r._sum.amount ?? 0),
                count: r._count.id,
            })),
            byPaymentMethod: byPaymentMethod.map((r) => ({
                method: r.paymentMethod ?? "UNSPECIFIED",
                total: Number(r._sum.amount ?? 0),
            })),
        };
    },
};
