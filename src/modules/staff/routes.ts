/** @format */

import { Router } from "express";
import {
    listStaff,
    getStaff,
    createStaff,
    updateStaff,
    deactivateStaff,
} from "./controllers";

// Replace with your actual middleware
import { authenticate, authorize } from "../../middlewares";

// ══════════════════════════════════════════════════════════════
// STAFF  /schools/:schoolId/staff
// ══════════════════════════════════════════════════════════════

const router = Router({ mergeParams: true });

router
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

router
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
export default router;
