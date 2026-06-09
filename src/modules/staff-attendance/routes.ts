/** @format */

import { Router } from "express";
import { listStaffAttendance, bulkStaffAttendance } from "./controllers";

// Replace with your actual middleware
import { authenticate, authorize } from "../../middlewares";

// ══════════════════════════════════════════════════════════════
// STAFF ATTENDANCE  /schools/:schoolId/staff-attendance
// Mounted separately
// ══════════════════════════════════════════════════════════════

const router = Router({ mergeParams: true });

router
    .route("/")
    .get(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        listStaffAttendance,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        bulkStaffAttendance,
    );

export default router;
