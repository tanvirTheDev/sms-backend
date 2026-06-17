/** @format */

import { Request, Response } from "express";
import { paymentService } from "./services";
import {
    initiatePaymentSchema,
    ipnSchema,
    paymentCallbackSchema,
    getSessionSchema,
    listSessionsQuerySchema,
} from "./schema";
import { SSLCommerzIPNPayload } from "./types";
import { schoolIdParamSchema } from "../school/schema";

// ─── Frontend redirect base URL ──────────────────────────────────
// In production, redirect browser to your frontend app after payment.

const FRONTEND_URL = process.env.FRONTEND_URL ?? "http://localhost:3000";

// ─── Error Handler ──────────────────────────────────────────────

function handleError(res: Response, err: any) {
    const NOT_FOUND_ERRORS = new Set([
        "FEE_COLLECTION_NOT_FOUND",
        "SESSION_NOT_FOUND",
    ]);
    const BAD_REQUEST_ERRORS = new Set([
        "FEE_ALREADY_PAID",
        "FEE_WAIVED",
        "PAYMENT_SESSION_ALREADY_PENDING",
    ]);
    const SERVICE_ERRORS = new Set(["GATEWAY_ERROR"]);

    if (NOT_FOUND_ERRORS.has(err.message)) {
        res.status(404).json({ success: false, message: err.message });
        return;
    }
    if (BAD_REQUEST_ERRORS.has(err.message)) {
        res.status(400).json({ success: false, message: err.message });
        return;
    }
    if (SERVICE_ERRORS.has(err.message)) {
        res.status(502).json({
            success: false,
            message: "Payment gateway unavailable. Please try again.",
        });
        return;
    }

    console.error("[Payments]", err);
    res.status(500).json({ success: false, message: "Internal server error" });
}

// ─── Validation Helper ──────────────────────────────────────────

function validationError(res: Response, error: any) {
    res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.flatten(),
    });
}

// ══════════════════════════════════════════════════════════════
// INITIATE PAYMENT
// POST /schools/:schoolId/payments/initiate
// ══════════════════════════════════════════════════════════════

export async function initiatePaymentController(req: Request, res: Response) {
    try {
        const parsed = initiatePaymentSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const userId = (req as any).user?.id ?? "";

        const result = await paymentService.initiate(
            params.schoolId,
            userId,
            body,
        );

        res.status(200).json({
            success: true,
            message: "Payment session initiated",
            data: {
                sessionId: result.sessionId,
                tranId: result.tranId,
                amount: result.amount,
                gatewayUrl: result.gatewayUrl,
                //TODO: Client must redirect the user to gatewayUrl
            },
        });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// IPN — server-to-server notification from SSLCommerz
// POST /api/v1/payments/ipn
// ══════════════════════════════════════════════════════════════
// CRITICAL: This must ALWAYS return HTTP 200.
// SSLCommerz retries IPN indefinitely if it receives a non-200.

export async function ipnController(req: Request, res: Response) {
    // Validate the minimum required fields
    const parsed = ipnSchema.safeParse({ body: req.body });

    if (!parsed.success) {
        // Still return 200 — we don't want SSLCommerz retrying
        console.error("[IPN] Invalid payload:", req.body);
        res.status(200).json({ received: true });
        return;
    }

    try {
        await paymentService.handleIPN(
            parsed.data.body as SSLCommerzIPNPayload,
        );
    } catch (err) {
        // Log but never return non-200 to SSLCommerz
        console.error("[IPN] Handler error:", err);
    }

    // Always 200 — this is critical
    res.status(200).json({ received: true });
}

// ══════════════════════════════════════════════════════════════
// SUCCESS REDIRECT
// GET /api/v1/payments/success?tran_id=TXN-xxx
// ══════════════════════════════════════════════════════════════

export async function paymentSuccessController(req: Request, res: Response) {
    try {
        const parsed = paymentCallbackSchema.safeParse({ query: req.query });
        if (!parsed.success) {
            res.redirect(
                `${FRONTEND_URL}/payment/error?reason=invalid_request`,
            );
            return;
        }

        const { tran_id } = parsed.data.query;
        const result = await paymentService.handleSuccess(tran_id);

        if (result.status === "COMPLETED") {
            // IPN already arrived and DB is updated
            res.redirect(
                `${FRONTEND_URL}/payment/success?tran_id=${tran_id}&fee_id=${result.feeCollectionId}`,
            );
        } else {
            // IPN hasn't arrived yet — frontend should poll GET /payments/session/:tranId
            res.redirect(
                `${FRONTEND_URL}/payment/processing?tran_id=${tran_id}`,
            );
        }
    } catch (err: any) {
        console.error("[Success Redirect]", err);
        res.redirect(`${FRONTEND_URL}/payment/error?reason=unknown`);
    }
}

// ══════════════════════════════════════════════════════════════
// FAIL REDIRECT
// GET /api/v1/payments/fail?tran_id=TXN-xxx
// ══════════════════════════════════════════════════════════════

export async function paymentFailController(req: Request, res: Response) {
    try {
        const parsed = paymentCallbackSchema.safeParse({ query: req.query });
        if (!parsed.success) {
            res.redirect(
                `${FRONTEND_URL}/payment/error?reason=invalid_request`,
            );
            return;
        }

        const { tran_id } = parsed.data.query;
        await paymentService.handleFail(tran_id);

        res.redirect(`${FRONTEND_URL}/payment/failed?tran_id=${tran_id}`);
    } catch (err) {
        console.error("[Fail Redirect]", err);
        res.redirect(`${FRONTEND_URL}/payment/error?reason=unknown`);
    }
}

// ══════════════════════════════════════════════════════════════
// CANCEL REDIRECT
// GET /api/v1/payments/cancel?tran_id=TXN-xxx
// ══════════════════════════════════════════════════════════════

export async function paymentCancelController(req: Request, res: Response) {
    try {
        const parsed = paymentCallbackSchema.safeParse({ query: req.query });
        if (!parsed.success) {
            res.redirect(
                `${FRONTEND_URL}/payment/error?reason=invalid_request`,
            );
            return;
        }

        const { tran_id } = parsed.data.query;
        await paymentService.handleCancel(tran_id);

        res.redirect(`${FRONTEND_URL}/payment/cancelled?tran_id=${tran_id}`);
    } catch (err) {
        console.error("[Cancel Redirect]", err);
        res.redirect(`${FRONTEND_URL}/payment/error?reason=unknown`);
    }
}

// ══════════════════════════════════════════════════════════════
// GET SESSION STATUS — for frontend polling after success redirect
// GET /schools/:schoolId/payments/session/:tranId
// ══════════════════════════════════════════════════════════════

export async function getSessionStatusController(req: Request, res: Response) {
    try {
        const parsed = getSessionSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await paymentService.getSessionStatus(
            params.schoolId,
            params.tranId,
        );
        res.status(200).json({ success: true, data });
    } catch (err: any) {
        if (err.message === "SESSION_NOT_FOUND") {
            res.status(404).json({
                success: false,
                message: "SESSION_NOT_FOUND",
            });
            return;
        }
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// LIST PAYMENT SESSIONS — admin view
// GET /schools/:schoolId/payments/sessions
// ══════════════════════════════════════════════════════════════

export async function listSessionsController(req: Request, res: Response) {
    try {
        const parsedSchoolId = schoolIdParamSchema.safeParse({
            params: req.params,
        });

        if (!parsedSchoolId.success) {
            return validationError(res, parsedSchoolId.error);
        }

        const schoolId = parsedSchoolId.data.params.schoolId;

        const parsedQuery = listSessionsQuerySchema.safeParse(req.query);

        if (!parsedQuery.success) {
            return validationError(res, parsedQuery.error);
        }

        const query = parsedQuery.data;

        const result = await paymentService.listSessions(schoolId, query);
        res.status(200).json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}
