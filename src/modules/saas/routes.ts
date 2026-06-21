/** @format */

import { Router } from "express";
import { saasController } from "./controllers";
import { authenticate, authorize } from "../../middlewares";

// SaaS routes are platform-level (not school-scoped) and restricted
// to SUPER_ADMIN. No authorizeSchool here — there is no :schoolId.
const saasRouter = Router({ mergeParams: true });

// Public — registered before the auth gate below. Used on the
// pricing page / onboarding flow, so it must not require a token.
saasRouter.route("/plans").get(saasController.getPlans);

saasRouter.use(authenticate, authorize("SUPER_ADMIN"));

saasRouter
    .route("/subscriptions")
    .get(saasController.listSubscriptions)
    .post(saasController.createSubscription);

saasRouter.route("/subscriptions/:id").patch(saasController.updateSubscription);

saasRouter
    .route("/subscriptions/:id/billing")
    .get(saasController.getBillingHistory)
    .post(saasController.createBillingRecord);

saasRouter.route("/dashboard").get(saasController.getPlatformDashboard);

export default saasRouter;
