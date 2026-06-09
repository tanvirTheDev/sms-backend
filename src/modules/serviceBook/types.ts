/** @format */

import { ServiceBookEntryType } from "../../generated/prisma/enums";

// ─── Service Book ────────────────────────────────────────────────

export interface CreateServiceBookEntryInput {
    type: ServiceBookEntryType;
    date: Date;
    description: string;
    orderRef?: string;
    attachment?: string;
}

export interface UpdateServiceBookEntryInput extends Partial<CreateServiceBookEntryInput> {}

// ─── Pagination ──────────────────────────────────────────────────

export interface PaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}
