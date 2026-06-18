/** @format */

import { z } from "zod";

// ─── Shared ───────────────────────────────────────────────────

const schoolIdParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
});

// ══════════════════════════════════════════════════════════════
// POST /schools/:schoolId/payments/initiate
// ══════════════════════════════════════════════════════════════
// Input is now feeStructureId + billing period — NOT feeCollectionId.
// The service owns find-or-create of the FeeCollection.

export const initiatePaymentSchema = z.object({
    params: schoolIdParams,
    body: z.object({
        feeStructureId: z.string().cuid("Invalid feeStructureId"),
        // Admin/accountant pass studentId explicitly.
        // STUDENT/PARENT role: omit — derived from JWT userId in the service.
        studentId: z.string().cuid("Invalid studentId").optional(),
        // Required when feeStructure.isRecurring = true (enforced in service).
        billingMonth: z.number().int().min(1).max(12).optional(),
        // Always required — identifies which year this payment belongs to.
        billingYear: z
            .number({
                message: "billingYear is required",
                error: "billingYear must be a number",
            })
            .int()
            .min(2000)
            .max(2100),
    }),
});

export type InitiatePaymentInput = z.infer<
    typeof initiatePaymentSchema
>["body"];

// ══════════════════════════════════════════════════════════════
// POST /api/v1/payments/ipn  (SSLCommerz server-to-server)
// ══════════════════════════════════════════════════════════════
// SSLCommerz sends form-encoded POST — use .passthrough() to allow
// any extra fields they add without failing validation.

export const ipnSchema = z.object({
    body: z
        .object({
            val_id: z.string().min(1),
            tran_id: z.string().min(1),
            status: z.string(),
            amount: z.string(),
            store_amount: z.string(),
            bank_tran_id: z.string().optional().default(""),
            card_type: z.string().optional().default(""),
            card_brand: z.string().optional().default(""),
        })
        .passthrough(),
});

// ══════════════════════════════════════════════════════════════
// GET /api/v1/payments/success|fail|cancel  (browser redirects)
// ══════════════════════════════════════════════════════════════

export const paymentCallbackSchema = z.object({
    query: z.object({
        tran_id: z.string().min(1, "tran_id is required"),
    }),
});

// ══════════════════════════════════════════════════════════════
// GET /schools/:schoolId/payments/session/:tranId
// ══════════════════════════════════════════════════════════════

export const getSessionStatusSchema = z.object({
    params: schoolIdParams.extend({
        tranId: z.string().min(1, "tranId is required"),
    }),
});

// ══════════════════════════════════════════════════════════════
// GET /schools/:schoolId/payments/sessions
// ══════════════════════════════════════════════════════════════

export const listSessionsSchema = z.object({
    params: schoolIdParams,
    query: z.object({
        page: z.coerce.number().int().positive().default(1),
        limit: z.coerce.number().int().positive().max(100).default(20),
        studentId: z.string().cuid().optional(),
        status: z
            .enum(["PENDING", "COMPLETED", "FAILED", "CANCELLED"])
            .optional(),
    }),
});
