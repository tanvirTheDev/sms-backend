/** @format */

import { Router } from "express";
import {
    listAcademicYears,
    getAcademicYear,
    createAcademicYear,
    updateAcademicYear,
    setCurrentAcademicYear,
    getCurrentAcademicYear,
    listCalendar,
    createCalendarEntry,
    updateCalendarEntry,
    deleteCalendarEntry,
} from "./controllers";

import { authenticate, authorize, authorizeSchool } from "../../middlewares";
import { UserRole } from "../../generated/prisma/enums";

const router = Router();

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

// ══════════════════════════════════════════════════════════════
// Calendar
// Base: /schools/:schoolId/academic-years/calendar
// ══════════════════════════════════════════════════════════════

router.get("/calendar", authenticate, authorizeSchool, listCalendar);

router.post(
    "/calendar",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    createCalendarEntry,
);

router.patch(
    "/calendar/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    updateCalendarEntry,
);

router.delete(
    "/calendar/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN),
    deleteCalendarEntry,
);

export default router;
