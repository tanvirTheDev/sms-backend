/** @format */

import { Router } from "express";
import {
    listGuardians,
    getGuardian,
    createGuardian,
    updateGuardian,
    deleteGuardian,
} from "./controllers";
import { authenticate, authorize } from "../../middlewares";

/**
 * Mounted at: /api/v1/schools/:schoolId/students/:studentId/guardians
 *
 * Role matrix
 * ─────────────────────────────────────────────────────────────────────
 * GET  /           (list)    → SCHOOL_ADMIN | PRINCIPAL | TEACHER | OFFICE_STAFF | PARENT
 * GET  /:id        (single)  → SCHOOL_ADMIN | PRINCIPAL | TEACHER | OFFICE_STAFF
 * POST /           (create)  → SCHOOL_ADMIN | PRINCIPAL | OFFICE_STAFF
 * PATCH /:id       (update)  → SCHOOL_ADMIN | PRINCIPAL | OFFICE_STAFF
 * DELETE /:id      (delete)  → SCHOOL_ADMIN | PRINCIPAL
 */

const router = Router({ mergeParams: true });

// All routes require a valid JWT
router.use(authenticate);

// ─── Read ───────────────────────────────────────────────────────

router.get(
    "/",
    authorize("SCHOOL_ADMIN", "PRINCIPAL", "TEACHER", "OFFICE_STAFF", "PARENT"),
    listGuardians,
);

router.get(
    "/:id",
    authorize("SCHOOL_ADMIN", "PRINCIPAL", "TEACHER", "OFFICE_STAFF"),
    getGuardian,
);

// ─── Write ──────────────────────────────────────────────────────

router.post(
    "/",
    authorize("SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
    createGuardian,
);

router.patch(
    "/:id",
    authorize("SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
    updateGuardian,
);

router.delete("/:id", authorize("SCHOOL_ADMIN", "PRINCIPAL"), deleteGuardian);

export default router;
