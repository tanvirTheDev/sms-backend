/** @format */

import { z } from "zod";

const ServiceBookEntryTypeSchema = z.enum([
    "JOINING",
    "TRANSFER",
    "PROMOTION",
    "INCREMENT",
    "MPO_ENLISTMENT",
    "MPO_CESSATION",
    "TRAINING",
    "DISCIPLINARY",
    "SUSPENSION",
    "RETIREMENT",
    "OTHER",
]);

// ─── Common Path Params ──────────────────────────────────────────

const schoolIdParams = z.object({ schoolId: z.string().cuid() });
const staffPathParams = schoolIdParams.extend({ staffId: z.string().cuid() });
const staffEntryParams = staffPathParams.extend({ id: z.string().cuid() });

// ─── Date coercion helper ────────────────────────────────────────

const dateString = z
    .string()
    .date("Must be a valid date in YYYY-MM-DD format")
    .transform((v) => new Date(v));

// ══════════════════════════════════════════════════════════════
// SERVICE BOOK
// ══════════════════════════════════════════════════════════════

export const listServiceBookSchema = z.object({
    params: staffPathParams,
});

const serviceBookBody = z.object({
    type: ServiceBookEntryTypeSchema,
    date: dateString,
    description: z.string().min(3).max(1000),
    orderRef: z.string().max(100).optional(),
    attachment: z.string().url().optional(),
});

export const createServiceBookEntrySchema = z.object({
    params: staffPathParams,
    body: serviceBookBody,
});

export const updateServiceBookEntrySchema = z.object({
    params: staffEntryParams,
    body: serviceBookBody
        .partial()
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field must be provided",
        }),
});

export const deleteServiceBookEntrySchema = z.object({
    params: staffEntryParams,
});
