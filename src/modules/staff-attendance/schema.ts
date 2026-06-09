/** @format */

import { z } from "zod";

// ─── Reusable Enum Schemas ───────────────────────────────────────
const AttendanceStatusSchema = z.enum(["PRESENT", "ABSENT", "LATE", "LEAVE"]);



// ─── Common Path Params ──────────────────────────────────────────

const schoolIdParams = z.object({ schoolId: z.string().cuid() });

const monthQuery = z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : undefined))
    .pipe(z.number().int().min(1).max(12).optional());

const yearQuery = z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : undefined))
    .pipe(z.number().int().min(2000).max(2100).optional());

// ══════════════════════════════════════════════════════════════
// STAFF ATTENDANCE
// ══════════════════════════════════════════════════════════════

export const listStaffAttendanceSchema = z.object({
    params: schoolIdParams,
    query: z.object({
        date: z.string().date().optional(),
        month: monthQuery,
        year: yearQuery,
        staffId: z.string().cuid().optional(),
    }),
});

export const bulkStaffAttendanceSchema = z.object({
    params: schoolIdParams,
    body: z.object({
        date: z.string().date("Must be a valid date in YYYY-MM-DD format"),
        records: z
            .array(
                z.object({
                    staffId: z.string().cuid(),
                    status: AttendanceStatusSchema,
                    note: z.string().max(200).optional(),
                }),
            )
            .min(1, "At least one attendance record is required"),
    }),
});
