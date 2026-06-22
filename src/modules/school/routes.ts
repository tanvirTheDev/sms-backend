/** @format */

import { Router } from "express";
import {
    listSchools,
    getSchool,
    createSchool,
    updateSchool,
    deactivateSchool,
    getSchoolDashboard,
    listSchoolSearch,
    uploadSchoolLogo,
} from "./controllers";
import {
    authenticate,
    authorize,
    authorizeSchool,
    searchRateLimiter,
} from "../../middlewares";
// import dynamicUpload from "../../middlewares/dynamicUpload";
import { UserRole } from "../../generated/prisma/enums";
import dynamicUpload from "../../middlewares/multer";

const router = Router({ mergeParams: true });

const { SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, TEACHER, OFFICE_STAFF } =
    UserRole;

// ══════════════════════════════════════════════════════════════
// SCHOOL
// ══════════════════════════════════════════════════════════════

router.get("/", authenticate, authorize(SUPER_ADMIN), listSchools);
router.get("/search", searchRateLimiter, listSchoolSearch);
router.post("/", authenticate, authorize(SUPER_ADMIN), createSchool);

router.get("/:id", authenticate, getSchool);

router.patch(
    "/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    updateSchool,
);
router.delete("/:id", authenticate, authorize(SUPER_ADMIN), deactivateSchool);

// ─── Logo ──────────────────────────────────────────────────────
router.post(
    "/:id/logo",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    dynamicUpload({ method: "single", fieldName: "logo" }),
    uploadSchoolLogo,
);

// ─── Dashboard ─────────────────────────────────────────────────
router.get(
    "/:schoolId/dashboard",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    getSchoolDashboard,
);

export default router;
