/** @format */

import { Router } from "express";
import {
    listLeaves,
    getLeave,
    createLeave,
    reviewLeave,
    cancelLeave,
    deleteLeave,
    listAllLeaves,
} from "./controllers";
import { authenticate, authorize } from "../../middlewares";

// ══════════════════════════════════════════════════════════════
// STAFF-SCOPED ROUTER
// Mounted at: /api/v1/schools/:schoolId/staff/:staffId/leaves
//
// Role matrix
// ─────────────────────────────────────────────────────────────
// GET    /                  → SCHOOL_ADMIN | PRINCIPAL | TEACHER | OFFICE_STAFF | ACCOUNTANT | LIBRARIAN
// GET    /:id               → SCHOOL_ADMIN | PRINCIPAL | TEACHER | OFFICE_STAFF | ACCOUNTANT | LIBRARIAN
// POST   /                  → SCHOOL_ADMIN | PRINCIPAL | TEACHER | OFFICE_STAFF | ACCOUNTANT | LIBRARIAN
// PATCH  /:id/review        → SCHOOL_ADMIN | PRINCIPAL   (review = approve/reject)
// PATCH  /:id/cancel        → SCHOOL_ADMIN | PRINCIPAL | TEACHER | OFFICE_STAFF | ACCOUNTANT | LIBRARIAN
// DELETE /:id               → SCHOOL_ADMIN | PRINCIPAL | TEACHER | OFFICE_STAFF | ACCOUNTANT | LIBRARIAN
// ══════════════════════════════════════════════════════════════

const staffLeaveRouter = Router({ mergeParams: true });
staffLeaveRouter.use(authenticate);

/** All staff roles that can interact with leave */
const ALL_STAFF = [
    "SUPER_ADMIN",
    "SCHOOL_ADMIN",
    "PRINCIPAL",
    "TEACHER",
    "OFFICE_STAFF",
    "ACCOUNTANT",
    "LIBRARIAN",
] as const;

const REVIEWERS = ["SCHOOL_ADMIN", "PRINCIPAL"] as const;

// ─── Read ───────────────────────────────────────────────────────

staffLeaveRouter.get("/", authorize(...ALL_STAFF), listLeaves);
staffLeaveRouter.get("/:id", authorize(...ALL_STAFF), getLeave);

// ─── Apply ──────────────────────────────────────────────────────

staffLeaveRouter.post("/", authorize(...ALL_STAFF), createLeave);

// ─── Review (approve / reject) ──────────────────────────────────

staffLeaveRouter.patch("/:id/review", authorize(...REVIEWERS), reviewLeave);

// ─── Cancel (self-service — ownership enforced in service) ──────

staffLeaveRouter.patch("/:id/cancel", authorize(...ALL_STAFF), cancelLeave);

// ─── Delete (PENDING only) ──────────────────────────────────────

staffLeaveRouter.delete("/:id", authorize(...ALL_STAFF), deleteLeave);

// ══════════════════════════════════════════════════════════════
// SCHOOL-SCOPED ROUTER  (admin dashboard — all staff at once)
// Mounted at: /api/v1/schools/:schoolId/leaves
//
// GET /   → paginated list of all leave applications for the school
// ══════════════════════════════════════════════════════════════

const schoolLeaveRouter = Router({ mergeParams: true });
schoolLeaveRouter.use(authenticate);

schoolLeaveRouter.get("/", authorize(...REVIEWERS), listAllLeaves);

export { staffLeaveRouter, schoolLeaveRouter };

/**
 * Default export is the staff-scoped router for convenience when only
 * the nested route is needed.
 */
export default staffLeaveRouter;
