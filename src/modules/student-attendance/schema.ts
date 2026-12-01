/** @format */
import { z } from "zod";
const schoolIdParams = z.object({ schoolId: z.string().cuid() });

const AttendanceStatusSchema = z.enum(["PRESENT", "ABSENT", "LATE", "LEAVE"]);
// ══════════════════════════════════════════════════════════════
// STUDENT ATTENDANCE
// ══════════════════════════════════════════════════════════════

export const listStudentAttendanceSchema = z.object({
    params: schoolIdParams,
    query: z.object({
        sectionId: z.string().cuid(),
        date: z.string().date().optional(),
        month: z
            .string()
            .optional()
            .transform((v) => (v ? parseInt(v, 10) : undefined))
            .pipe(z.number().int().min(1).max(12).optional()),
        year: z
            .string()
            .optional()
            .transform((v) => (v ? parseInt(v, 10) : undefined))
            .pipe(z.number().int().min(2000).max(2100).optional()),
    }),
});

export const bulkStudentAttendanceSchema = z.object({
    params: schoolIdParams,
    body: z.object({
        sectionId: z.string().cuid(),
        date: z.string().date(),
        records: z
            .array(
                z.object({
                    studentId: z.string().cuid(),
                    status: AttendanceStatusSchema,
                    note: z.string().max(200).optional(),
                }),
            )
            .min(1, "At least one attendance record is required"),
    }),
});

export const scanQrSchema = z.object({
    params: schoolIdParams,
    body: z.object({
        payload: z.string().min(16).max(256),
    }),
});

export const monthlyAttendanceReportSchema = z.object({
    params: schoolIdParams,
    query: z.object({
        sectionId: z.string().cuid(),
        month: z
            .string()
            .transform((v) => parseInt(v, 10))
            .pipe(z.number().int().min(1).max(12)),
        year: z
            .string()
            .transform((v) => parseInt(v, 10))
            .pipe(z.number().int().min(2000).max(2100)),
    }),
});
