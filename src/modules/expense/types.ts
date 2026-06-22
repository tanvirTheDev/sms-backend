/** @format */

import { PaymentMethod } from "../../generated/prisma/enums";

export interface CreateExpenseInput {
    category: string;
    description: string;
    amount: number;
    date: Date;
    paymentMethod?: PaymentMethod;
    attachment?: string; // Cloudinary URL — set by controller after upload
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
    page: number;
    limit: number;
    month?: number;
    year?: number;
    category?: string;
    paymentMethod?: PaymentMethod;
    fromDate?: Date;
    toDate?: Date;
}

export interface ExpenseSummaryQuery {
    month?: number;
    year?: number;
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

export interface ExpenseSummaryResponse {
    totalAmount: number;
    totalCount: number;
    byCategory: { category: string; total: number; count: number }[];
    byPaymentMethod: { method: string | null; total: number; count: number }[];
}

export interface PaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}
