/** @format */

import { Router } from "express";
import {
    listServiceBook,
    createServiceBookEntry,
    updateServiceBookEntry,
    deleteServiceBookEntry,
} from "./controllers";

import { authenticate, authorize } from "../../middlewares";
import dynamicUpload from "../../middlewares/multer";
// import dynamicUpload from "../../middlewares/dynamicUpload";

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
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        dynamicUpload({ method: "single", fieldName: "attachment" }),
        createServiceBookEntry,
    );

router
    .route("/:id")
    .patch(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        dynamicUpload({ method: "single", fieldName: "attachment" }),
        updateServiceBookEntry,
    )
    .delete(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN"),
        deleteServiceBookEntry,
    );

export default router;
