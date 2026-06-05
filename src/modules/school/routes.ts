/** @format */

import { Router } from "express";
import {
    listSchools,
    getSchool,
    createSchool,
    updateSchool,
    deactivateSchool,
    getSchoolDashboard,
    listCampuses,
    createCampus,
    updateCampus,
    deleteCampus,
    listWings,
    createWing,
    updateWing,
} from "./controllers";
import { authenticate, authorize, authorizeSchool } from "../../middlewares";
import { UserRole } from "../../generated/prisma/enums";

const router = Router();

const { SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, TEACHER, OFFICE_STAFF } =
    UserRole;

// ══════════════════════════════════════════════════════════════
// SCHOOL
// ══════════════════════════════════════════════════════════════

router.get("/", authenticate, authorize(SUPER_ADMIN), listSchools);

router.post("/", authenticate, authorize(SUPER_ADMIN), createSchool);

router.get("/:id", authenticate, getSchool);

router.patch(
    "/:id",
    authenticate,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    updateSchool,
);

router.delete("/:id", authenticate, authorize(SUPER_ADMIN), deactivateSchool);

// ─── Dashboard ─────────────────────────────────────────────────
router.get(
    "/:schoolId/dashboard",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    getSchoolDashboard,
);

// ══════════════════════════════════════════════════════════════
// CAMPUS
// ══════════════════════════════════════════════════════════════

router.get("/:schoolId/campuses", authenticate, authorizeSchool, listCampuses);

router.post(
    "/:schoolId/campuses",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    createCampus,
);

router.patch(
    "/:schoolId/campuses/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    updateCampus,
);

router.delete(
    "/:schoolId/campuses/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN),
    deleteCampus,
);

// ══════════════════════════════════════════════════════════════
// WING
// ══════════════════════════════════════════════════════════════

router.get("/:schoolId/wings", authenticate, authorizeSchool, listWings);

router.post(
    "/:schoolId/wings",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    createWing,
);

router.patch(
    "/:schoolId/wings/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    updateWing,
);

export default router;
