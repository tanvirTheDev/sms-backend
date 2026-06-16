/** @format */

import { Router } from "express";
import {
    listFeeStructures,
    getFeeStructure,
    createFeeStructure,
    updateFeeStructure,
    deleteFeeStructure,
    listFeeCollections,
    getFeeCollection,
    createFeeCollection,
    updateFeeCollection,
    getDueReport,
    getFeeSummary,
    getMyFees,
} from "./controllers";
import { authenticate, authorize } from "../../middlewares";

// ══════════════════════════════════════════════════════════════
// FEE STRUCTURE ROUTER
// Mounted at: /api/v1/schools/:schoolId/fee-structures
// ══════════════════════════════════════════════════════════════

export const feeStructureRouter = Router({ mergeParams: true });

feeStructureRouter
    .route("/")
    .get(
        authenticate,
        authorize(
            "SUPER_ADMIN",
            "SCHOOL_ADMIN",
            "PRINCIPAL",
            "ACCOUNTANT",
            "OFFICE_STAFF",
        ),
        listFeeStructures,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"),
        createFeeStructure,
    );

feeStructureRouter
    .route("/:id")
    .get(
        authenticate,
        authorize(
            "SUPER_ADMIN",
            "SCHOOL_ADMIN",
            "PRINCIPAL",
            "ACCOUNTANT",
            "OFFICE_STAFF",
        ),
        getFeeStructure,
    )
    .patch(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"),
        updateFeeStructure,
    )
    .delete(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN"),
        deleteFeeStructure,
    );

// ══════════════════════════════════════════════════════════════
// FEE COLLECTION ROUTER
// Mounted at: /api/v1/schools/:schoolId/fee-collections
// ══════════════════════════════════════════════════════════════

export const feeCollectionRouter = Router({ mergeParams: true });

// ── Reports  (must be registered before /:id) ─────────────────

// GET /schools/:schoolId/fee-collections/due-report
feeCollectionRouter.get(
    "/due-report",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "ACCOUNTANT"),
    getDueReport,
);

// GET /schools/:schoolId/fee-collections/summary
feeCollectionRouter.get(
    "/summary",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "ACCOUNTANT"),
    getFeeSummary,
);

feeCollectionRouter.get(
    "/my-fees",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT", "PARENT", "STUDENT"),
    getMyFees,
);

// ── CRUD ──────────────────────────────────────────────────────

feeCollectionRouter
    .route("/")
    .get(
        authenticate,
        authorize(
            "SUPER_ADMIN",
            "SCHOOL_ADMIN",
            "PRINCIPAL",
            "ACCOUNTANT",
            "OFFICE_STAFF",
        ),
        listFeeCollections,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT", "OFFICE_STAFF"),
        createFeeCollection,
    );

feeCollectionRouter
    .route("/:id")
    .get(
        authenticate,
        authorize(
            "SUPER_ADMIN",
            "SCHOOL_ADMIN",
            "PRINCIPAL",
            "ACCOUNTANT",
            "OFFICE_STAFF",
            "PARENT",
        ),
        getFeeCollection,
    )
    .patch(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"),
        updateFeeCollection,
    );
