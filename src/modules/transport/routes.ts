/** @format */

import { Router } from "express";
import {
    listVehicles,
    getVehicle,
    createVehicle,
    updateVehicle,
    deactivateVehicle,
    listTransportRoutes,
    getTransportRoute,
    createTransportRoute,
    updateTransportRoute,
    deleteTransportRoute,
    listTransportAssignments,
    createTransportAssignment,
    deleteTransportAssignment,
} from "./controllers";
import { authenticate, authorize } from "../../middlewares";

// ══════════════════════════════════════════════════════════════
// VEHICLE ROUTER
// Mounted at: /api/v1/schools/:schoolId/transport/vehicles
// ══════════════════════════════════════════════════════════════

export const vehicleRouter = Router({ mergeParams: true });

vehicleRouter
    .route("/")
    .get(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        listVehicles,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        createVehicle,
    );

vehicleRouter
    .route("/:id")
    .get(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        getVehicle,
    )
    .patch(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        updateVehicle,
    )
    .delete(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        deactivateVehicle,
    );

// ══════════════════════════════════════════════════════════════
// TRANSPORT ROUTE ROUTER
// Mounted at: /api/v1/schools/:schoolId/transport/routes
// ══════════════════════════════════════════════════════════════

export const transportRouteRouter = Router({ mergeParams: true });

transportRouteRouter
    .route("/")
    .get(
        authenticate,
        authorize(
            "SUPER_ADMIN",
            "SCHOOL_ADMIN",
            "PRINCIPAL",
            "OFFICE_STAFF",
            "PARENT",
        ),
        listTransportRoutes,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        createTransportRoute,
    );

transportRouteRouter
    .route("/:id")
    .get(
        authenticate,
        authorize(
            "SUPER_ADMIN",
            "SCHOOL_ADMIN",
            "PRINCIPAL",
            "OFFICE_STAFF",
            "PARENT",
        ),
        getTransportRoute,
    )
    .patch(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        updateTransportRoute,
    )
    .delete(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
        deleteTransportRoute,
    );

// ══════════════════════════════════════════════════════════════
// TRANSPORT ASSIGNMENT ROUTER
// Mounted at: /api/v1/schools/:schoolId/transport/assignments
// ══════════════════════════════════════════════════════════════

export const transportAssignmentRouter = Router({ mergeParams: true });

transportAssignmentRouter
    .route("/")
    .get(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        listTransportAssignments,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        createTransportAssignment,
    );

transportAssignmentRouter.delete(
    "/:id",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
    deleteTransportAssignment,
);
