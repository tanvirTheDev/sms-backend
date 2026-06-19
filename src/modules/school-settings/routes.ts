/** @format */

import { Router } from "express";
// import { authenticate } from "../../middleware/auth.middleware";
// import { requireRoles } from "../../middleware/role.middleware";
import * as controller from "./controller";
import { authenticate, authorize } from "../../middlewares";

const router = Router({ mergeParams: true });

// All routes require authentication.
// schoolId comes from the parent router: /schools/:schoolId/settings

router.use(authenticate);

// ── GET    /schools/:schoolId/settings
// Accessible by any authenticated user of the school (read their own portal config)
router.get("/", controller.getSettings);

// ── PATCH  /schools/:schoolId/settings
// Only admins can change school-wide settings
router.patch(
    "/",
    authorize("SCHOOL_ADMIN", "PRINCIPAL", "SUPER_ADMIN"),
    controller.updateSettings,
);

// ── GET    /schools/:schoolId/settings/counters
router.get(
    "/counters",
    authorize("SCHOOL_ADMIN", "PRINCIPAL", "SUPER_ADMIN"),
    controller.getCounters,
);

// ── PATCH  /schools/:schoolId/settings/counters/reset
// Dangerous — only super admin or school admin
router.patch(
    "/counters/reset",
    authorize("SCHOOL_ADMIN", "SUPER_ADMIN"),
    controller.resetCounter,
);

export default router;
