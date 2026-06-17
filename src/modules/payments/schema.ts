/** @format */

import { z } from "zod";

// ─── Common Params ───────────────────────────────────────────────

const schoolIdParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
});

// ══════════════════════════════════════════════════════════════
// INITIATE PAYMENT
// POST /schools/:schoolId/payments/initiate
// ══════════════════════════════════════════════════════════════

export const initiatePaymentSchema = z.object({
    params: schoolIdParams,
    body: z.object({
        feeCollectionId: z.string().cuid("Invalid feeCollectionId"),
        // studentId comes from the JWT (req.user.id → student record)
        // but we allow explicit override for admin-initiated payments
        studentId: z.string().cuid("Invalid studentId").optional(),
    }),
});

// ══════════════════════════════════════════════════════════════
// IPN — server-to-server POST from SSLCommerz (no auth)
// POST /api/v1/payments/ipn
// ══════════════════════════════════════════════════════════════
// SSLCommerz sends form-encoded data — be loose with the shape.
// We only require the two fields we use; everything else passes through.

export const ipnSchema = z.object({
    body: z
        .object({
            val_id: z.string().min(1, "val_id is required"),
            tran_id: z.string().min(1, "tran_id is required"),
            status: z.string(),
            amount: z.string(),
            store_amount: z.string(),
            bank_tran_id: z.string().optional().default(""),
            card_type: z.string().optional().default(""),
            card_brand: z.string().optional().default(""),
            card_no: z.string().optional().default(""),
        })
        .passthrough(), // allow SSLCommerz to add extra fields without failing
});

// ══════════════════════════════════════════════════════════════
// SUCCESS / FAIL / CANCEL — browser redirects from SSLCommerz
// GET /api/v1/payments/success|fail|cancel
// ══════════════════════════════════════════════════════════════
// SSLCommerz appends tran_id as a query param on redirect.

export const paymentCallbackSchema = z.object({
    query: z.object({
        tran_id: z.string().min(1, "tran_id is required"),
    }),
});

// ══════════════════════════════════════════════════════════════
// GET SESSION STATUS
// GET /schools/:schoolId/payments/session/:tranId
// ══════════════════════════════════════════════════════════════

export const getSessionSchema = z.object({
    params: schoolIdParams.extend({
        tranId: z.string().min(1, "tranId is required"),
    }),
});

export const listSessionsQuerySchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().default(20),
    studentId: z.string().optional(),
    status: z.string().optional(),
});
