/** @format */

import type { Request, Response } from "express";
import { paymentService } from "./services";
import {
    initiatePaymentSchema,
    ipnSchema,
    paymentCallbackSchema,
    getSessionStatusSchema,
    listSessionsSchema,
} from "./schema";
import { validationError, handleError } from "../../utils/response";

// ── POST /schools/:schoolId/payments/initiate ─────────────────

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
            message: "PAYMENT_SESSION_INITIATED",
            data: {
                sessionId: result.sessionId,
                tranId: result.tranId,
                amount: result.amount,
                // Client must redirect the user to this URL
                gatewayUrl: result.gatewayUrl,
            },
        });
    } catch (err) {
        handleError(res, err);
    }
}

// ── POST /api/v1/payments/ipn ─────────────────────────────────
// SSLCommerz calls this server-to-server.
// Always return HTTP 200 — a non-200 triggers their retry loop.

export async function ipnController(req: Request, res: Response) {
    try {
        const parsed = ipnSchema.safeParse({ body: req.body });
        if (!parsed.success) {
            res.status(200).json({ success: false, message: "INVALID_IPN" });
            return;
        }

        const result = await paymentService.handleIpn(
            parsed.data.body as Record<string, string>,
        );

        res.status(200).json({ success: true, data: result });
    } catch (err) {
        // Log internally — never return non-200 to SSLCommerz
        console.error("[IPN error]", err);
        res.status(200).json({ success: false });
    }
}

// ── GET /api/v1/payments/success ──────────────────────────────
// Browser redirect from SSLCommerz after successful payment.
// IPN arrives separately — this just sends the user to the frontend.

export async function paymentSuccessController(req: Request, res: Response) {
    try {
        const parsed = paymentCallbackSchema.safeParse({ query: req.query });
        if (!parsed.success) {
            res.redirect(`${process.env.FRONTEND_URL}/payment/failed`);
            return;
        }
        const { tran_id } = parsed.data.query;
        res.redirect(
            `${process.env.FRONTEND_URL}/payment/success?tran_id=${tran_id}`,
        );
    } catch (err) {
        handleError(res, err);
    }
}

// ── GET /api/v1/payments/fail ─────────────────────────────────

export async function paymentFailController(req: Request, res: Response) {
    const parsed = paymentCallbackSchema.safeParse({ query: req.query });
    const tran_id = parsed.success ? parsed.data.query.tran_id : "";

    await paymentService.resolveSession(tran_id, "FAILED");

    res.redirect(
        `${process.env.FRONTEND_URL}/payment/failed?tran_id=${tran_id}`,
    );
}

export async function paymentCancelController(req: Request, res: Response) {
    const parsed = paymentCallbackSchema.safeParse({ query: req.query });
    const tran_id = parsed.success ? parsed.data.query.tran_id : "";

    await paymentService.resolveSession(tran_id, "CANCELLED");

    res.redirect(
        `${process.env.FRONTEND_URL}/payment/cancelled?tran_id=${tran_id}`,
    );
}

// ── GET /schools/:schoolId/payments/session/:tranId ───────────
// Frontend polls this after the browser redirect, waiting for IPN
// to flip the status from PENDING → COMPLETED.

export async function getSessionStatusController(req: Request, res: Response) {
    try {
        const parsed = getSessionStatusSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { schoolId, tranId } = parsed.data.params;
        const session = await paymentService.getSessionStatus(schoolId, tranId);

        res.status(200).json({ success: true, data: session });
    } catch (err) {
        handleError(res, err);
    }
}

// ── GET /schools/:schoolId/payments/sessions ──────────────────

export async function listSessionsController(req: Request, res: Response) {
    try {
        const parsed = listSessionsSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { schoolId } = parsed.data.params;
        const result = await paymentService.listSessions(
            schoolId,
            parsed.data.query,
        );

        res.status(200).json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}
