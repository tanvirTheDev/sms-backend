/** @format */

import { Router } from "express";
import {
    listServiceBook,
    createServiceBookEntry,
    updateServiceBookEntry,
    deleteServiceBookEntry,
} from "./controllers";

// Replace with your actual middleware
import { authenticate, authorize } from "../../middlewares";

// ══════════════════════════════════════════════════════════════
// STAFF  /schools/:schoolId/staff
// ══════════════════════════════════════════════════════════════

const router = Router({ mergeParams: true });

// ── Service Book  /schools/:schoolId/staff/:staffId/service-book ─

router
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

router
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

export default router;
