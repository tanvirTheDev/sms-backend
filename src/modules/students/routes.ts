/** @format */

import { Router } from "express";
import { authenticate, authorize } from "../../middlewares";
// import dynamicUpload from "../../middleware/upload.middleware";
import {
    listStudents,
    getStudent,
    createStudent,
    updateStudent,
    dropStudent,
    generateIdCard,
    getStudentQr,
    getResultCard,
} from "./controllers";
import dynamicUpload from "../../middlewares/multer";

// ══════════════════════════════════════════════════════════════
// ROUTER
// Mounted at: /api/v1/schools/:schoolId/students
// ══════════════════════════════════════════════════════════════

const router = Router({ mergeParams: true });

// ── GET  / — list students
// ── POST / — enroll student (with optional photo)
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
        dynamicUpload({ method: "single", fieldName: "photo" }),
        createStudent,
    );

// ── GET    /:id — student detail with guardians
// ── PATCH  /:id — update student (with optional new photo)
// ── DELETE /:id — soft drop student (body: { dropReason })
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
        dynamicUpload({ method: "single", fieldName: "photo" }),
        updateStudent,
    )
    .delete(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        dropStudent,
    );

// ── POST /:id/id-card — generate / regenerate student ID card
router.post(
    "/:id/id-card",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
    generateIdCard,
);

// ── GET /:id/qr — on-screen attendance QR (current version, no revoke)
router.get(
    "/:id/qr",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
    getStudentQr,
);

// ── GET /:studentId/result-card — full result card across exams
// Must be defined after /:id routes — Express matches top-down.
// "result-card" is not a cuid so it won't conflict with /:id,
// but /:studentId/result-card is a different param segment entirely.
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
