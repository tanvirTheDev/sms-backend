/** @format */
import { Router } from "express";
import { authenticate, authorize } from "../../middlewares";
import {
    createCircular,
    deleteCircular,
    getCircular,
    listCirculars,
    publishCircular,
    updateCircular,
} from "./controllers";
// ══════════════════════════════════════════════════════════════
// CIRCULAR ROUTER
// Mounted at: /api/v1/schools/:schoolId/circulars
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
        listCirculars,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"), //TODO: upload file
        createCircular,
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
        getCircular,
    )
    .patch(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        updateCircular,
    )
    .delete(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        deleteCircular,
    );

// PATCH /schools/:schoolId/circulars/:id/publish
router.patch(
    "/:id/publish",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
    publishCircular,
);

export default router;
