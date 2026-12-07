"use strict";
/** @format */
Object.defineProperty(exports, "__esModule", { value: true });
exports.schoolPaymentRouter = exports.publicPaymentRouter = void 0;
const express_1 = require("express");
const controllers_1 = require("./controllers");
const middlewares_1 = require("../../middlewares");
// ══════════════════════════════════════════════════════════════
// PUBLIC ROUTER — no auth (browser redirects + SSLCommerz IPN)
// Mounted at: /api/v1/payments
// ══════════════════════════════════════════════════════════════
exports.publicPaymentRouter = (0, express_1.Router)();
// SSLCommerz server-to-server IPN — MUST be public, MUST return 200
exports.publicPaymentRouter.post("/ipn", controllers_1.ipnController);
// Browser redirects from SSLCommerz — no auth (user may not have token in URL)
exports.publicPaymentRouter.post("/success", controllers_1.paymentSuccessController);
exports.publicPaymentRouter.post("/fail", controllers_1.paymentFailController);
exports.publicPaymentRouter.post("/cancel", controllers_1.paymentCancelController);
// ══════════════════════════════════════════════════════════════
// SCHOOL-SCOPED ROUTER — auth required
// Mounted at: /api/v1/schools/:schoolId/payments
// ══════════════════════════════════════════════════════════════
exports.schoolPaymentRouter = (0, express_1.Router)({ mergeParams: true });
// Initiate a payment session — student, parent, or accountant/admin
exports.schoolPaymentRouter.post("/initiate", middlewares_1.authenticate, (0, middlewares_1.authorize)("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT", "OFFICE_STAFF", "PARENT", "STUDENT"), controllers_1.initiatePaymentController);
// Poll session status (frontend polls this after success redirect
// while waiting for IPN to arrive)
exports.schoolPaymentRouter.get("/session/:tranId", middlewares_1.authenticate, (0, middlewares_1.authorize)("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT", "OFFICE_STAFF", "PARENT", "STUDENT"), controllers_1.getSessionStatusController);
// Admin: list all payment sessions for the school
exports.schoolPaymentRouter.get("/sessions", middlewares_1.authenticate, (0, middlewares_1.authorize)("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"), controllers_1.listSessionsController);
//# sourceMappingURL=routes.js.map