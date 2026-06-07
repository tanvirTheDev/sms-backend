/** @format */

import { Router } from "express";
import {
    listCalendar,
    createCalendarEntry,
    updateCalendarEntry,
    deleteCalendarEntry,
} from "./controllers";
import { authenticate, authorize, authorizeSchool } from "../../middlewares";
import { UserRole } from "../../generated/prisma/enums";

const router = Router({ mergeParams: true });

const { SUPER_ADMIN, SCHOOL_ADMIN } = UserRole;

// Base: /schools/:schoolId/calendar

router.get("/", authenticate, authorizeSchool, listCalendar);

router.post(
    "/",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN),
    createCalendarEntry,
);

router.patch(
    "/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN),
    updateCalendarEntry,
);

router.delete(
    "/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN),
    deleteCalendarEntry,
);

export default router;
