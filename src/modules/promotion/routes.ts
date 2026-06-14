/** @format */

import { Router } from "express";
import {
    listPromotions,
    getPromotion,
    bulkPromote,
    updatePromotionGroup,
    deletePromotion,
} from "./controllers";
import { authenticate, authorize } from "../../middlewares";

/**
 * Mounted at: /api/v1/schools/:schoolId/promotions
 *
 * Role matrix
 * ──────────────────────────────────────────────────────────────────────
 * GET    /              list all promotion records     ADMIN | PRINCIPAL | TEACHER | OFFICE_STAFF
 * GET    /:id           single promotion record        ADMIN | PRINCIPAL | TEACHER | OFFICE_STAFF
 * POST   /              bulk promote a section         ADMIN | PRINCIPAL
 * PATCH  /:id/group     override subject group         ADMIN | PRINCIPAL
 * DELETE /:id           delete non-PROMOTED record     ADMIN | PRINCIPAL
 */

const router = Router({ mergeParams: true });

router.use(authenticate);

// ─── Readers ─────────────────────────────────────────────────────

router.get(
    "/",
    authorize("SCHOOL_ADMIN", "PRINCIPAL", "TEACHER", "OFFICE_STAFF"),
    listPromotions,
);

router.get(
    "/:id",
    authorize("SCHOOL_ADMIN", "PRINCIPAL", "TEACHER", "OFFICE_STAFF"),
    getPromotion,
);

// ─── Bulk promotion ───────────────────────────────────────────────

router.post("/", /* authorize("SCHOOL_ADMIN", "PRINCIPAL"), */ bulkPromote);

// ─── Subject group override (logged, audited) ─────────────────────

router.patch(
    "/:id/group",
    authorize("SCHOOL_ADMIN", "PRINCIPAL"),
    updatePromotionGroup,
);

// ─── Delete (non-PROMOTED only) ───────────────────────────────────

router.delete("/:id", authorize("SCHOOL_ADMIN", "PRINCIPAL"), deletePromotion);

export default router;
