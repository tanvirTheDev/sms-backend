/** @format */

import { Router } from "express";
import { authenticate, authorize } from "../../middlewares";
import dynamicUpload from "../../middlewares/multer";
import {
    listAdmissions,
    getAdmission,
    createAdmission,
    updateAdmission,
    cancelAdmission,
    rejectAdmission,
    admitApplication,
} from "./controllers";

// ══════════════════════════════════════════════════════════════
// ROUTER
// Mounted at: /api/v1/schools/:schoolId/admissions
// ══════════════════════════════════════════════════════════════

const router = Router({ mergeParams: true });

const STAFF_ROLES = [
    "SUPER_ADMIN",
    "SCHOOL_ADMIN",
    "PRINCIPAL",
    "OFFICE_STAFF",
] as const;

// ── GET  / — list applications
// ── POST / — submit application (with optional photo)
router
    .route("/")
    .get(authenticate, authorize(...STAFF_ROLES), listAdmissions)
    .post(
        authenticate,
        authorize(...STAFF_ROLES),
        dynamicUpload({ method: "single", fieldName: "photo" }),
        createAdmission,
    );

// ── GET    /:id — application detail
// ── PATCH  /:id — update (only while still APPLIED)
// ── DELETE /:id — cancel (only while still APPLIED)
router
    .route("/:id")
    .get(authenticate, authorize(...STAFF_ROLES), getAdmission)
    .patch(
        authenticate,
        authorize(...STAFF_ROLES),
        dynamicUpload({ method: "single", fieldName: "photo" }),
        updateAdmission,
    )
    .delete(authenticate, authorize(...STAFF_ROLES), cancelAdmission);

// ── POST /:id/admit — convert application into an enrolled Student
router.post(
    "/:id/admit",
    authenticate,
    authorize(...STAFF_ROLES),
    admitApplication,
);

// ── POST /:id/reject — reject application
router.post(
    "/:id/reject",
    authenticate,
    authorize(...STAFF_ROLES),
    rejectAdmission,
);

export default router;
