/** @format */

import { ServiceBookEntryType } from "../../generated/prisma/enums";

// ─── Service Book ────────────────────────────────────────────────
// `attachment` is no longer accepted as a raw URL in the request body
// — it's resolved server-side from the uploaded file (if any) via
// dynamicUpload + uploadToCloudinary, then passed into the service
// as a plain string (or omitted/undefined if no file was attached).

export interface CreateServiceBookEntryInput {
    type: ServiceBookEntryType;
    date: Date;
    description: string;
    orderRef?: string;
    attachment?: string;
}

export interface UpdateServiceBookEntryInput extends Partial<
    Omit<CreateServiceBookEntryInput, "attachment">
> {
    attachment?: string;
    // Explicit removal signal — distinct from "attachment not provided
    // in this request" (undefined = leave unchanged). Set by the
    // controller when the caller sends removeAttachment=true with no
    // new file, so a stale Cloudinary URL can be cleared deliberately.
    removeAttachment?: boolean;
}

// ─── Pagination ──────────────────────────────────────────────────

export interface PaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}
