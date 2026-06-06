/** @format */
import { z } from "zod";

const schoolIdParams = z.object({ schoolId: z.string().cuid() });
const studentPathParams = schoolIdParams.extend({
    studentId: z.string().cuid(),
});
const TransferStatusSchema = z.enum(["ISSUED", "RECEIVED", "CANCELLED"]);
// ══════════════════════════════════════════════════════════════
// TRANSFER CERTIFICATE
// ══════════════════════════════════════════════════════════════

export const getTransferCertSchema = z.object({
    params: studentPathParams,
});

export const createTransferCertSchema = z.object({
    params: studentPathParams,
    body: z.object({
        reason: z.string().max(500).optional(),
        lastClassStudied: z.string().max(100).optional(),
        lastExamResult: z.string().max(100).optional(),
        conductGrade: z.string().max(50).optional(),
        characterIssued: z.boolean().optional().default(true),
    }),
});

export const updateTransferStatusSchema = z.object({
    params: studentPathParams,
    body: z.object({
        status: TransferStatusSchema,
    }),
});
