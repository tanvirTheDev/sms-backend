/** @format */

import { Router } from "express";
import {
    listStaff,
    getStaff,
    createStaff,
    updateStaff,
    deactivateStaff,
    listServiceBook,
    createServiceBookEntry,
    updateServiceBookEntry,
    deleteServiceBookEntry,
    listStaffAttendance,
    bulkStaffAttendance,
    listLeave,
    createLeave,
    reviewLeave,
    listSalary,
    createSalaryRecord,
    updateSalaryRecord,
    getSalarySlip,
} from "./controllers";

// Replace with your actual middleware
import { authenticate, authorize } from "../../middlewares";

// ══════════════════════════════════════════════════════════════
// STAFF  /schools/:schoolId/staff
// ══════════════════════════════════════════════════════════════

export const staffRouter = Router({ mergeParams: true });

staffRouter
    .route("/")
    .get(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        listStaff,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        createStaff,
    );

staffRouter
    .route("/:id")
    .get(
        authenticate,
        authorize(
            "SUPER_ADMIN",
            "SCHOOL_ADMIN",
            "PRINCIPAL",
            "OFFICE_STAFF",
            "TEACHER",
        ),
        getStaff,
    )
    .patch(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        updateStaff,
    )
    .delete(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        deactivateStaff,
    );

// ── Service Book  /schools/:schoolId/staff/:staffId/service-book ─

staffRouter
    .route("/:staffId/service-book")
    .get(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        listServiceBook,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        createServiceBookEntry,
    );

staffRouter
    .route("/:staffId/service-book/:id")
    .patch(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        updateServiceBookEntry,
    )
    .delete(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN"),
        deleteServiceBookEntry,
    );

// ── Leave  /schools/:schoolId/staff/:staffId/leaves ──────────────

staffRouter
    .route("/:staffId/leaves")
    .get(
        authenticate,
        authorize(
            "SUPER_ADMIN",
            "SCHOOL_ADMIN",
            "PRINCIPAL",
            "OFFICE_STAFF",
            "TEACHER",
        ),
        listLeave,
    )
    .post(
        authenticate,
        authorize(
            "SUPER_ADMIN",
            "SCHOOL_ADMIN",
            "PRINCIPAL",
            "TEACHER",
            "OFFICE_STAFF",
            "LIBRARIAN",
        ),
        createLeave,
    );

staffRouter.patch(
    "/:staffId/leaves/:id/review",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
    reviewLeave,
);

// ══════════════════════════════════════════════════════════════
// STAFF ATTENDANCE  /schools/:schoolId/staff-attendance
// Mounted separately
// ══════════════════════════════════════════════════════════════

export const staffAttendanceRouter = Router({ mergeParams: true });

staffAttendanceRouter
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

// ══════════════════════════════════════════════════════════════
// SALARY  /schools/:schoolId/salary
// Mounted separately
// ══════════════════════════════════════════════════════════════

export const salaryRouter = Router({ mergeParams: true });

salaryRouter
    .route("/")
    .get(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "ACCOUNTANT"),
        listSalary,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"),
        createSalaryRecord,
    );

salaryRouter.patch(
    "/:id",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"),
    updateSalaryRecord,
);

salaryRouter.get(
    "/:id/slip",
    authenticate,
    authorize(
        "SUPER_ADMIN",
        "SCHOOL_ADMIN",
        "PRINCIPAL",
        "ACCOUNTANT",
        "TEACHER",
        "OFFICE_STAFF",
    ),
    getSalarySlip,
);
