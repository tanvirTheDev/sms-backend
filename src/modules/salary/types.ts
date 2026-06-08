/** @format */

import { PaymentMethod } from "../../generated/prisma/enums";

// ─── Salary ──────────────────────────────────────────────────────

export interface CreateSalaryRecordInput {
    staffId: string;
    academicYearId: string;
    month: number;
    year: number;
    isMPOEligible?: boolean;
    mpoAmount?: number;
    schoolAmount?: number;
    bonus?: number;
    deduction?: number;
    netAmount: number;
    isPaid?: boolean;
    paymentMethod?: PaymentMethod;
    note?: string;
}

export interface UpdateSalaryRecordInput extends Partial<CreateSalaryRecordInput> {}

export interface ListSalaryQuery {
    staffId?: string;
    month?: number;
    year?: number;
    isPaid?: boolean;
}

// ─── Pagination ──────────────────────────────────────────────────

export interface PaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}
