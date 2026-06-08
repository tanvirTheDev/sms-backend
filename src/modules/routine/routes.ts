/** @format */

import { Router } from "express";

import {
    listRoutine,
    createRoutine,
    updateRoutine,
    deleteRoutine,
} from "./controllers";
import { authenticate, authorize, authorizeSchool } from "../../middlewares";

/**
 * Mounted at: /api/v1/schools/:schoolId/classes/:classId/routine
 *
 * Role matrix
 * ─────────────────────────────────────────────────────────────
 * GET    (list)    → any authenticated school member
 * POST   (create)  → SCHOOL_ADMIN | PRINCIPAL
 * PATCH  (update)  → SCHOOL_ADMIN | PRINCIPAL
 * DELETE (delete)  → SCHOOL_ADMIN | PRINCIPAL
 */

const router = Router({ mergeParams: true });

// All routes require a valid JWT
router.use(authenticate);
//TODO: uncomment later router.use(authorizeSchool);

// ─── Read ───────────────────────────────────────────────────────

router.get(
    "/",
    authorize(
        "SCHOOL_ADMIN",
        "PRINCIPAL",
        "TEACHER",
        "OFFICE_STAFF",
        "STUDENT",
        "PARENT",
    ),
    listRoutine,
);

// ─── Write ──────────────────────────────────────────────────────

router.post("/", authorize("SCHOOL_ADMIN", "PRINCIPAL"), createRoutine);

router.patch("/:id", authorize("SCHOOL_ADMIN", "PRINCIPAL"), updateRoutine);

router.delete("/:id", authorize("SCHOOL_ADMIN", "PRINCIPAL"), deleteRoutine);

export default router;
