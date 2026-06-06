/** @format */

import { Router } from "express";
import {
    listStudents,
    getStudent,
    createStudent,
    updateStudent,
    dropStudent,
    generateIdCard,
    getResultCard,
    listGuardians,
    createGuardian,
    updateGuardian,
    deleteGuardian,
    listStudentAttendance,
    bulkStudentAttendance,
    monthlyAttendanceReport,
    bulkPromote,
    updatePromotionGroup,
    getTransferCert,
    createTransferCert,
    updateTransferStatus,
} from "./controllers";
import { authenticate, authorize } from "../../middlewares";

// ─── Auth / RBAC middleware placeholder ────────────────────────
// Replace with your actual authenticate() and authorize() middlewares


const router = Router({ mergeParams: true });

// ══════════════════════════════════════════════════════════════
// STUDENTS  /schools/:schoolId/students
// ══════════════════════════════════════════════════════════════

router
    .route("/")
    .get(
        authenticate,
        authorize(
            "SUPER_ADMIN",
            "SCHOOL_ADMIN",
            "PRINCIPAL",
            "TEACHER",
            "ACCOUNTANT",
            "OFFICE_STAFF",
        ),
        listStudents,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        createStudent,
    );

router
    .route("/:id")
    .get(
        authenticate,
        authorize(
            "SUPER_ADMIN",
            "SCHOOL_ADMIN",
            "PRINCIPAL",
            "TEACHER",
            "ACCOUNTANT",
            "OFFICE_STAFF",
            "PARENT",
            "STUDENT",
        ),
        getStudent,
    )
    .patch(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        updateStudent,
    )
    .delete(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        dropStudent,
    );

// ID Card
router.post(
    "/:id/id-card",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
    generateIdCard,
);

// Result card
router.get(
    "/:studentId/result-card",
    authenticate,
    authorize(
        "SUPER_ADMIN",
        "SCHOOL_ADMIN",
        "PRINCIPAL",
        "TEACHER",
        "PARENT",
        "STUDENT",
    ),
    getResultCard,
);

// ══════════════════════════════════════════════════════════════
// GUARDIANS  /schools/:schoolId/students/:studentId/guardians
// ══════════════════════════════════════════════════════════════

router
    .route("/:studentId/guardians")
    .get(
        authenticate,
        authorize(
            "SUPER_ADMIN",
            "SCHOOL_ADMIN",
            "PRINCIPAL",
            "TEACHER",
            "OFFICE_STAFF",
            "PARENT",
        ),
        listGuardians,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        createGuardian,
    );

router
    .route("/:studentId/guardians/:id")
    .patch(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        updateGuardian,
    )
    .delete(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        deleteGuardian,
    );

// ══════════════════════════════════════════════════════════════
// TRANSFER CERTIFICATE  /schools/:schoolId/students/:studentId/transfer-certificate
// ══════════════════════════════════════════════════════════════

router
    .route("/:studentId/transfer-certificate")
    .get(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        getTransferCert,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        createTransferCert,
    )
    .patch(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        updateTransferStatus,
    );

export default router;

// ══════════════════════════════════════════════════════════════
// STUDENT ATTENDANCE  /schools/:schoolId/student-attendance
// Mounted separately at /schools/:schoolId/student-attendance
// ══════════════════════════════════════════════════════════════

export const attendanceRouter = Router({ mergeParams: true });

attendanceRouter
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

attendanceRouter.get(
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

// ══════════════════════════════════════════════════════════════
// PROMOTIONS  /schools/:schoolId/promotions
// Mounted separately at /schools/:schoolId/promotions
// ══════════════════════════════════════════════════════════════

export const promotionRouter = Router({ mergeParams: true });

promotionRouter.post(
    "/",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
    bulkPromote,
);

promotionRouter.patch(
    "/:id/group",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
    updatePromotionGroup,
);
