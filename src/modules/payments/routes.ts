/** @format */

import { Router } from "express";
import {
    initiatePaymentController,
    ipnController,
    paymentSuccessController,
    paymentFailController,
    paymentCancelController,
    getSessionStatusController,
    listSessionsController,
} from "./controllers";
import { authenticate, authorize } from "../../middlewares";

// ══════════════════════════════════════════════════════════════
// PUBLIC ROUTER — no auth (browser redirects + SSLCommerz IPN)
// Mounted at: /api/v1/payments
// ══════════════════════════════════════════════════════════════

export const publicPaymentRouter = Router();

// SSLCommerz server-to-server IPN — MUST be public, MUST return 200
publicPaymentRouter.post("/ipn", ipnController);

// Browser redirects from SSLCommerz — no auth (user may not have token in URL)
publicPaymentRouter.post("/success", paymentSuccessController);
publicPaymentRouter.post("/fail", paymentFailController);
publicPaymentRouter.post("/cancel", paymentCancelController);

// ══════════════════════════════════════════════════════════════
// SCHOOL-SCOPED ROUTER — auth required
// Mounted at: /api/v1/schools/:schoolId/payments
// ══════════════════════════════════════════════════════════════

export const schoolPaymentRouter = Router({ mergeParams: true });

// Initiate a payment session — student, parent, or accountant/admin
schoolPaymentRouter.post(
    "/initiate",
    authenticate,
    authorize(
        "SUPER_ADMIN",
        "SCHOOL_ADMIN",
        "ACCOUNTANT",
        "OFFICE_STAFF",
        "PARENT",
        "STUDENT",
    ),
    initiatePaymentController,
);

// Poll session status (frontend polls this after success redirect
// while waiting for IPN to arrive)
schoolPaymentRouter.get(
    "/session/:tranId",
    authenticate,
    authorize(
        "SUPER_ADMIN",
        "SCHOOL_ADMIN",
        "ACCOUNTANT",
        "OFFICE_STAFF",
        "PARENT",
        "STUDENT",
    ),
    getSessionStatusController,
);

// Admin: list all payment sessions for the school
schoolPaymentRouter.get(
    "/sessions",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"),
    listSessionsController,
);
