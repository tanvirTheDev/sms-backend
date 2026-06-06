/** @format */

import { Request, Response } from "express";
import { routineService, ROUTINE_ERRORS } from "./services";
import {
    listRoutineSchema,
    createRoutineSchema,
    updateRoutineSchema,
    deleteRoutineSchema,
} from "./schema";

// ─── Error Handler ──────────────────────────────────────────────

function handleError(res: Response, err: any): void {
    const CONFLICT_ERRORS = new Set([ROUTINE_ERRORS.CONFLICT]);

    const NOT_FOUND_ERRORS = new Set([
        ROUTINE_ERRORS.NOT_FOUND,
        ROUTINE_ERRORS.CLASS_NOT_FOUND,
        ROUTINE_ERRORS.SECTION_NOT_FOUND,
        ROUTINE_ERRORS.SUBJECT_NOT_FOUND,
        ROUTINE_ERRORS.TEACHER_NOT_FOUND,
    ]);

    const BAD_REQUEST_ERRORS = new Set([ROUTINE_ERRORS.CLASS_SUBJECT_MISMATCH]);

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

function validationError(res: Response, error: any): void {
    res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.flatten(),
    });
}

// ══════════════════════════════════════════════════════════════
// ROUTINE CONTROLLERS
// ══════════════════════════════════════════════════════════════

/**
 * GET /schools/:schoolId/classes/:classId/routine
 * Query: sectionId?, dayOfWeek?
 * Roles: all authenticated
 */
export async function listRoutine(req: Request, res: Response): Promise<void> {
    try {
        const parsed = listRoutineSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await routineService.list(
            params.schoolId,
            params.classId,
            query ?? {},
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * POST /schools/:schoolId/classes/:classId/routine
 * Body: RoutineBody
 * Roles: SCHOOL_ADMIN, PRINCIPAL
 */
export async function createRoutine(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const parsed = createRoutineSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await routineService.create(
            params.schoolId,
            params.classId,
            body,
        );
        res.status(201).json({
            success: true,
            message: "Routine entry added",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * PATCH /schools/:schoolId/classes/:classId/routine/:id
 * Body: Partial<RoutineBody>
 * Roles: SCHOOL_ADMIN, PRINCIPAL
 */
export async function updateRoutine(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const parsed = updateRoutineSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await routineService.update(
            params.schoolId,
            params.classId,
            params.id,
            body,
        );
        res.status(200).json({
            success: true,
            message: "Routine entry updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * DELETE /schools/:schoolId/classes/:classId/routine/:id
 * Roles: SCHOOL_ADMIN, PRINCIPAL
 */
export async function deleteRoutine(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const parsed = deleteRoutineSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await routineService.delete(params.schoolId, params.classId, params.id);
        res.status(200).json({
            success: true,
            message: "Routine entry deleted",
        });
    } catch (err) {
        handleError(res, err);
    }
}
