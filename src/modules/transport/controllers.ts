/** @format */

import { Request, Response } from "express";
import {
    vehicleService,
    transportRouteService,
    transportAssignmentService,
} from "./services";
import {
    listVehiclesSchema,
    getVehicleSchema,
    createVehicleSchema,
    updateVehicleSchema,
    deactivateVehicleSchema,
    listTransportRoutesSchema,
    getTransportRouteSchema,
    createTransportRouteSchema,
    updateTransportRouteSchema,
    deleteTransportRouteSchema,
    listTransportAssignmentsSchema,
    createTransportAssignmentSchema,
    deleteTransportAssignmentSchema,
} from "./schema";

// ─── Error Handler ──────────────────────────────────────────────

function handleError(res: Response, err: any) {
    const CONFLICT_ERRORS = new Set([
        "REGISTRATION_NO_CONFLICT",
        "ROUTE_NAME_CONFLICT",
        "ASSIGNMENT_CONFLICT",
    ]);
    const NOT_FOUND_ERRORS = new Set([
        "VEHICLE_NOT_FOUND",
        "ROUTE_NOT_FOUND",
        "STUDENT_NOT_FOUND",
        "ACADEMIC_YEAR_NOT_FOUND",
        "ASSIGNMENT_NOT_FOUND",
    ]);
    const BAD_REQUEST_ERRORS = new Set([
        "VEHICLE_ALREADY_INACTIVE",
        "ROUTE_HAS_ASSIGNMENTS",
        "INVALID_STOP_NAME",
    ]);

    if (CONFLICT_ERRORS.has(err.message)) {
        res.status(409).json({ success: false, message: err.message });
        return;
    }
    if (NOT_FOUND_ERRORS.has(err.message)) {
        res.status(404).json({ success: false, message: err.message });
        return;
    }
    if (BAD_REQUEST_ERRORS.has(err.message)) {
        res.status(400).json({ success: false, message: err.message });
        return;
    }

    console.error(err);
    res.status(500).json({ success: false, message: "Internal server error" });
}

// ─── Validation Helper ──────────────────────────────────────────

function validationError(res: Response, error: any) {
    res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.flatten(),
    });
}

// ══════════════════════════════════════════════════════════════
// VEHICLE CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listVehicles(req: Request, res: Response) {
    try {
        const parsed = listVehiclesSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const result = await vehicleService.list(params.schoolId, query ?? {});
        res.status(200).json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getVehicle(req: Request, res: Response) {
    try {
        const parsed = getVehicleSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await vehicleService.getById(params.schoolId, params.id);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createVehicle(req: Request, res: Response) {
    try {
        const parsed = createVehicleSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await vehicleService.create(params.schoolId, body);
        res.status(201).json({ success: true, message: "Vehicle added", data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateVehicle(req: Request, res: Response) {
    try {
        const parsed = updateVehicleSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await vehicleService.update(
            params.schoolId,
            params.id,
            body,
        );
        res.status(200).json({
            success: true,
            message: "Vehicle updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deactivateVehicle(req: Request, res: Response) {
    try {
        const parsed = deactivateVehicleSchema.safeParse({
            params: req.params,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await vehicleService.deactivate(params.schoolId, params.id);
        res.status(200).json({ success: true, message: "Vehicle deactivated" });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// TRANSPORT ROUTE CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listTransportRoutes(req: Request, res: Response) {
    try {
        const parsed = listTransportRoutesSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const result = await transportRouteService.list(
            params.schoolId,
            query ?? {},
        );
        res.status(200).json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getTransportRoute(req: Request, res: Response) {
    try {
        const parsed = getTransportRouteSchema.safeParse({
            params: req.params,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await transportRouteService.getById(
            params.schoolId,
            params.id,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createTransportRoute(req: Request, res: Response) {
    try {
        const parsed = createTransportRouteSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await transportRouteService.create(params.schoolId, body);
        res.status(201).json({ success: true, message: "Route created", data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateTransportRoute(req: Request, res: Response) {
    try {
        const parsed = updateTransportRouteSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await transportRouteService.update(
            params.schoolId,
            params.id,
            body,
        );
        res.status(200).json({ success: true, message: "Route updated", data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deleteTransportRoute(req: Request, res: Response) {
    try {
        const parsed = deleteTransportRouteSchema.safeParse({
            params: req.params,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await transportRouteService.delete(params.schoolId, params.id);
        res.status(200).json({ success: true, message: "Route deleted" });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// TRANSPORT ASSIGNMENT CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listTransportAssignments(req: Request, res: Response) {
    try {
        const parsed = listTransportAssignmentsSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const result = await transportAssignmentService.list(
            params.schoolId,
            query ?? {},
        );
        res.status(200).json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createTransportAssignment(req: Request, res: Response) {
    try {
        const parsed = createTransportAssignmentSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await transportAssignmentService.create(
            params.schoolId,
            body,
        );
        res.status(201).json({
            success: true,
            message: "Student assigned to route",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deleteTransportAssignment(req: Request, res: Response) {
    try {
        const parsed = deleteTransportAssignmentSchema.safeParse({
            params: req.params,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await transportAssignmentService.delete(params.schoolId, params.id);
        res.status(200).json({ success: true, message: "Assignment removed" });
    } catch (err) {
        handleError(res, err);
    }
}
