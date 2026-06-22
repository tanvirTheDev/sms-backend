/** @format */

import { Router } from "express";
import {
    listSubscriptions,
    createSubscription,
    updateSubscription,
    getBillingHistory,
    createBillingRecord,
    getPlatformDashboard,
    getPlans,
    uploadPlatformLogo,
} from "./controllers";
import { authenticate, authorize } from "../../middlewares";
// import dynamicUpload from "../../middlewares/dynamicUpload";
import { UserRole } from "../../generated/prisma/enums";
import dynamicUpload from "../../middlewares/multer";

const router = Router({ mergeParams: true });

const { SUPER_ADMIN } = UserRole;

// ══════════════════════════════════════════════════════════════
// PUBLIC — no auth. Must be registered before the SUPER_ADMIN
// gate below since they're shown on the pricing/onboarding page.
// ══════════════════════════════════════════════════════════════

router.get("/plans", getPlans);

// ══════════════════════════════════════════════════════════════
// SUBSCRIPTION (SUPER_ADMIN only — platform-level, no :schoolId)
// ══════════════════════════════════════════════════════════════

router.get(
    "/subscriptions",
    authenticate,
    authorize(SUPER_ADMIN),
    listSubscriptions,
);
router.post(
    "/subscriptions",
    authenticate,
    authorize(SUPER_ADMIN),
    createSubscription,
);

router.patch(
    "/subscriptions/:id",
    authenticate,
    authorize(SUPER_ADMIN),
    updateSubscription,
);

// ─── Billing ─────────────────────────────────────────────────────

router.get(
    "/subscriptions/:id/billing",
    authenticate,
    authorize(SUPER_ADMIN),
    getBillingHistory,
);
router.post(
    "/subscriptions/:id/billing",
    authenticate,
    authorize(SUPER_ADMIN),
    createBillingRecord,
);

// ══════════════════════════════════════════════════════════════
// PLATFORM DASHBOARD
// ══════════════════════════════════════════════════════════════

router.get(
    "/dashboard",
    authenticate,
    authorize(SUPER_ADMIN),
    getPlatformDashboard,
);

// ══════════════════════════════════════════════════════════════
// PLATFORM LOGO
// ══════════════════════════════════════════════════════════════

router.post(
    "/settings/logo",
    authenticate,
    authorize(SUPER_ADMIN),
    dynamicUpload({ method: "single", fieldName: "logo" }),
    uploadPlatformLogo,
);

export default router;
