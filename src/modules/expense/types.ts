/** @format **/

import { PaymentMethod } from "../../generated/prisma/enums";

// ─── Expense ─────────────────────────────────────────────────────

export interface CreateExpenseInput {
    category: string;
    description: string;
    amount: number;
    date: Date;
    paymentMethod?: PaymentMethod;
    attachment?: string;
}

export interface UpdateExpenseInput {
    category?: string;
    description?: string;
    amount?: number;
    date?: Date;
    paymentMethod?: PaymentMethod;
    attachment?: string;
}

export interface ListExpensesQuery {
    page?: number;
    limit?: number;
    month?: number;
    year?: number;
    category?: string;
    paymentMethod?: PaymentMethod;
    fromDate?: Date;
    toDate?: Date;
}

export interface ExpenseResponse {
    id: string;
    schoolId: string;
    category: string;
    description: string;
    amount: number;
    date: Date;
    paymentMethod: PaymentMethod | null;
    attachment: string | null;
    createdBy: string;
    createdAt: Date;
}

export interface ExpenseSummary {
    totalAmount: number;
    totalCount: number;
    byCategory: { category: string; total: number; count: number }[];
    byPaymentMethod: { method: string; total: number }[];
}

export interface PaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}
