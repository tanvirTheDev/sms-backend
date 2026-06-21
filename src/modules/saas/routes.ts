/** @format */

import { Router } from "express";
import { authenticate } from "../middlewares/authenticate.js";
import { authorize } from "../middlewares/authorize.js";
import { saasController } from "./saas.controller.js";

// SaaS routes are platform-level (not school-scoped) and restricted
// to SUPER_ADMIN. No authorizeSchool here — there is no :schoolId.
const router = Router({ mergeParams: true });

router.use(authenticate, authorize(["SUPER_ADMIN"]));

router
    .route("/subscriptions")
    .get(saasController.listSubscriptions)
    .post(saasController.createSubscription);

router.route("/subscriptions/:id").patch(saasController.updateSubscription);

router
    .route("/subscriptions/:id/billing")
    .get(saasController.getBillingHistory)
    .post(saasController.createBillingRecord);

router.route("/dashboard").get(saasController.getPlatformDashboard);

export default router;
