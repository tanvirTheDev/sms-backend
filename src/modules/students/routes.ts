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
        //TODO: upload photo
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

export default router;
