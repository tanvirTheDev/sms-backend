/** @format */

import {
    FeeType,
    PaymentMethod,
    PaymentStatus,
} from "../../generated/prisma/enums";

// ─── Fee Structure ───────────────────────────────────────────────

export interface CreateFeeStructureInput {
    academicYearId: string;
    classId: string;
    feeType: FeeType;
    name: string;
    amount: number;
    dueDay?: number;
    isRecurring?: boolean;
}

export interface UpdateFeeStructureInput {
    feeType?: FeeType;
    name?: string;
    amount?: number;
    dueDay?: number;
    isRecurring?: boolean;
}

export interface ListFeeStructuresQuery {
    academicYearId?: string;
    classId?: string;
    feeType?: FeeType;
}

export interface FeeStructureResponse {
    id: string;
    schoolId: string;
    academicYearId: string;
    classId: string;
    feeType: FeeType;
    name: string;
    amount: number;
    dueDay: number | null;
    isRecurring: boolean;
    createdAt: Date;
}

// ─── Fee Collection ──────────────────────────────────────────────

export interface CreateFeeCollectionInput {
    studentId: string;
    academicYearId: string;
    feeStructureId?: string;
    feeType: FeeType;
    billingMonth?: number;
    billingYear: number;
    amount: number;
    discount?: number;
    waiverReason?: string;
    paidAmount?: number;
    status?: PaymentStatus;
    paymentMethod?: PaymentMethod;
    transactionId?: string;
}

export interface UpdateFeeCollectionInput {
    discount?: number;
    waiverReason?: string;
    paidAmount?: number;
    status?: PaymentStatus;
    paymentMethod?: PaymentMethod;
    transactionId?: string;
}

export interface ListFeeCollectionsQuery {
    page?: number;
    limit?: number;
    studentId?: string;
    status?: PaymentStatus;
    feeType?: FeeType;
    billingMonth?: number;
    billingYear?: number;
    academicYearId?: string;
}

export interface FeeCollectionResponse {
    id: string;
    schoolId: string;
    studentId: string;
    academicYearId: string;
    feeType: FeeType;
    billingMonth: number | null;
    billingYear: number;
    amount: number;
    discount: number;
    paidAmount: number;
    status: PaymentStatus;
    paymentMethod: PaymentMethod | null;
    receiptNo: string | null;
    paidAt: Date | null;
    createdAt: Date;
}

// ─── Due Report ──────────────────────────────────────────────────

export interface DueReportQuery {
    academicYearId?: string;
    classId?: string;
    sectionId?: string;
}

export interface StudentDueEntry {
    studentId: string;
    studentName: string;
    studentRoll: string;
    sectionName: string;
    className: string;
    totalDue: number;
    collections: {
        id: string;
        feeType: FeeType;
        billingMonth: number | null;
        billingYear: number;
        amount: number;
        paidAmount: number;
        outstanding: number;
        status: PaymentStatus;
    }[];
}

// ─── Fee Summary ─────────────────────────────────────────────────

export interface FeeSummaryQuery {
    academicYearId?: string;
    billingMonth?: number;
    billingYear?: number;
}

// ─── Pagination ──────────────────────────────────────────────────

export interface PaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}
