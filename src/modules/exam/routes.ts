/** @format */

import { Router } from "express";
import { authenticate, authorize } from "../../middlewares";
import {
    listExamSchedules,
    createExamSchedule,
    updateExamSchedule,
    deleteExamSchedule,
    publishExamSchedule,
    listExamResults,
    bulkUpsertResults,
    publishExamResults,
    getStudentResultCard,
    getExamSchedule,
} from "./controllers";
import { getExamEligibilityController } from "./controllers";
// ══════════════════════════════════════════════════════════════
// EXAM SCHEDULE ROUTER
// Mounted at: /api/v1/schools/:schoolId/exams
// ══════════════════════════════════════════════════════════════

export const examRouter = Router({ mergeParams: true });

// GET  /schools/:schoolId/exams
examRouter.get(
    "/",
    authenticate,
    authorize(
        "SUPER_ADMIN",
        "SCHOOL_ADMIN",
        "PRINCIPAL",
        "TEACHER",
        "OFFICE_STAFF",
        "STUDENT",
        "PARENT",
        "GUARDIAN",
    ),
    listExamSchedules,
);

// POST /schools/:schoolId/exams
examRouter.post(
    "/",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
    createExamSchedule,
);

examRouter.get(
    "/:id",
    authenticate,
    // authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "STUDENT", "PRINCIPAL", "PARENT"),
    getExamSchedule,
);

// PATCH  /schools/:schoolId/exams/:id
examRouter.patch(
    "/:id",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
    updateExamSchedule,
);

// DELETE /schools/:schoolId/exams/:id
examRouter.delete(
    "/:id",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
    deleteExamSchedule,
);

// PATCH /schools/:schoolId/exams/:examId/publish
examRouter.patch(
    "/:examId/publish",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
    publishExamSchedule,
);

// alongside your other :examId-scoped routes (publish, results, etc.)
examRouter.get(
    "/:examId/eligibility",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "TEACHER"),
    getExamEligibilityController,
);
// ── Results (nested under exam) ────────────────────────────────

// GET  /schools/:schoolId/exams/:examId/results
examRouter.get(
    "/:examId/results",
    authenticate,
    authorize(
        "SUPER_ADMIN",
        "SCHOOL_ADMIN",
        "PRINCIPAL",
        "TEACHER",
        "OFFICE_STAFF",
        "STUDENT",
        "PARENT",
        "GUARDIAN",
    ),
    listExamResults,
);

// POST /schools/:schoolId/exams/:examId/results
examRouter.post(
    "/:examId/results",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "TEACHER"),
    bulkUpsertResults,
);

// PATCH /schools/:schoolId/exams/:examId/results/publish
examRouter.patch(
    "/:examId/results/publish",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
    publishExamResults,
);

// ══════════════════════════════════════════════════════════════
// STUDENT RESULT CARD ROUTER
// Mounted at: /api/v1/schools/:schoolId/students/:studentId
// ══════════════════════════════════════════════════════════════

export const studentResultCardRouter = Router({ mergeParams: true });

// GET /schools/:schoolId/students/:studentId/result-card
studentResultCardRouter.get(
    "/",
    authenticate,
    authorize(
        "SUPER_ADMIN",
        "SCHOOL_ADMIN",
        "PRINCIPAL",
        "TEACHER",
        "OFFICE_STAFF",
        "STUDENT",
        "PARENT",
        "GUARDIAN",
    ),
    getStudentResultCard,
);

// TODO: GET /schools/:schoolId/exams/:examId/eligibility
// endpoint that returns which students are blocked.
