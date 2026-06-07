/** @format */

import { Router } from "express";
import {
    listNotices,
    getNotice,
    createNotice,
    updateNotice,
    publishNotice,
    deleteNotice,
} from "./controllers";
import { authenticate, authorize } from "../../middlewares";

// Replace with your actual middleware

// ══════════════════════════════════════════════════════════════
// NOTICE ROUTER
// Mounted at: /api/v1/schools/:schoolId/notices
// ══════════════════════════════════════════════════════════════

const router = Router({ mergeParams: true });

router
    .route("/")
    .get(
        authenticate,
        authorize(
            "SUPER_ADMIN",
            "SCHOOL_ADMIN",
            "PRINCIPAL",
            "TEACHER",
            "OFFICE_STAFF",
            "PARENT",
            "STUDENT",
        ),
        listNotices,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        createNotice,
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
            "OFFICE_STAFF",
            "PARENT",
            "STUDENT",
        ),
        getNotice,
    )
    .patch(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        updateNotice,
    )
    .delete(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        deleteNotice,
    );

// PATCH /schools/:schoolId/notices/:id/publish
router.patch(
    "/:id/publish",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
    publishNotice,
);

export default router;
