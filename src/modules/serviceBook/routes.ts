/** @format */

import { Router } from "express";
import {
    listServiceBook,
    createServiceBookEntry,
    updateServiceBookEntry,
    deleteServiceBookEntry,
} from "./controllers";

import { authenticate, authorize } from "../../middlewares";

const router = Router({ mergeParams: true });

// ── Service Book  /schools/:schoolId/staff/:staffId/service-book ─

router
    .route("/")
    .get(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        listServiceBook,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"), //TODO: upload file
        createServiceBookEntry,
    );

router
    .route("/:id")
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
