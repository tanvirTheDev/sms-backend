/** @format */
import { Router } from "express";
import { authenticate, authorize } from "../../middlewares";
import {
    bulkStudentAttendance,
    listStudentAttendance,
    monthlyAttendanceReport,
} from "./controllers";
// ══════════════════════════════════════════════════════════════
// STUDENT ATTENDANCE  /schools/:schoolId/student-attendance
// Mounted separately at /schools/:schoolId/student-attendance
// ══════════════════════════════════════════════════════════════

const router = Router({ mergeParams: true });
router
    .route("/")
    .get(
        authenticate,
        authorize(
            "SUPER_ADMIN",
            "SCHOOL_ADMIN",
            "PRINCIPAL",
            "TEACHER",
            "OFFICE_STAFF",
        ),
        listStudentAttendance,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "TEACHER"),
        bulkStudentAttendance,
    );

router.get(
    "/monthly-report",
    authenticate,
    authorize(
        "SUPER_ADMIN",
        "SCHOOL_ADMIN",
        "PRINCIPAL",
        "TEACHER",
        "ACCOUNTANT",
    ),
    monthlyAttendanceReport,
);

export default router;
