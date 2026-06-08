/** @format */

import { Router } from "express";
import { authenticate, authorize } from "../../middlewares";

import {
    createSalaryRecord,
    getSalarySlip,
    listSalary,
    updateSalaryRecord,
} from "./controllers";

// ══════════════════════════════════════════════════════════════
// SALARY  /schools/:schoolId/salary
// Mounted separately
// ══════════════════════════════════════════════════════════════

const router = Router({ mergeParams: true });

router
    .route("/")
    .get(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "ACCOUNTANT"),
        listSalary,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"),
        createSalaryRecord,
    );

router.patch(
    "/:id",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"),
    updateSalaryRecord,
);

router.get(
    "/:id/slip",
    authenticate,
    authorize(
        "SUPER_ADMIN",
        "SCHOOL_ADMIN",
        "PRINCIPAL",
        "ACCOUNTANT",
        "TEACHER",
        "OFFICE_STAFF",
    ),
    getSalarySlip,
);

export default router;
