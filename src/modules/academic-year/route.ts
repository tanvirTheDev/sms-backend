/** @format */

import { Router } from "express";
import {
    listAcademicYears,
    getAcademicYear,
    createAcademicYear,
    updateAcademicYear,
    setCurrentAcademicYear,
    getCurrentAcademicYear,
} from "./controllers";

import { authenticate, authorize, authorizeSchool } from "../../middlewares";
import { UserRole } from "../../generated/prisma/enums";

const router = Router({ mergeParams: true });

const { SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL } = UserRole;

// ══════════════════════════════════════════════════════════════
// Academic Years
// Base: /schools/:schoolId/academic-years
// ══════════════════════════════════════════════════════════════

router.get("/", authenticate, authorizeSchool, listAcademicYears);

router.post(
    "/",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    createAcademicYear,
);

router.get("/current", authenticate, authorizeSchool, getCurrentAcademicYear);

router.get("/:id", authenticate, authorizeSchool, getAcademicYear);

router.patch(
    "/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    updateAcademicYear,
);

router.patch(
    "/:id/set-current",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    setCurrentAcademicYear,
);

export default router;
