/** @format */
import { Router } from "express";
import { authenticate, authorize } from "../../middlewares";
import {
    createTransferCert,
    getTransferCert,
    updateTransferStatus,
} from "./controllers";
const router = Router({ mergeParams: true });

router
    .route("/:studentId/transfer-certificate")
    .get(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        getTransferCert,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        createTransferCert,
    )
    .patch(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        updateTransferStatus,
    );

export default router;
