/** @format */

import { Request, Response } from "express";
import { guardianService, GUARDIAN_ERRORS } from "./services";
import {
    listGuardiansSchema,
    getGuardianSchema,
    createGuardianSchema,
    updateGuardianSchema,
    deleteGuardianSchema,
} from "./schema";

// ─── Error Handler ──────────────────────────────────────────────

function handleError(res: Response, err: any): void {
    const CONFLICT_ERRORS = new Set([GUARDIAN_ERRORS.RELATION_CONFLICT]);

    const NOT_FOUND_ERRORS = new Set([
        GUARDIAN_ERRORS.STUDENT_NOT_FOUND,
        GUARDIAN_ERRORS.GUARDIAN_NOT_FOUND,
    ]);

    const BAD_REQUEST_ERRORS = new Set([
        GUARDIAN_ERRORS.LAST_EMERGENCY_CONTACT,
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

function validationError(res: Response, error: any): void {
    res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.flatten(),
    });
}

// ══════════════════════════════════════════════════════════════
// GUARDIAN CONTROLLERS
// ══════════════════════════════════════════════════════════════

/**
 * GET /schools/:schoolId/students/:studentId/guardians
 * Roles: SCHOOL_ADMIN | PRINCIPAL | TEACHER | OFFICE_STAFF | PARENT (own child)
 */
export async function listGuardians(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        console.log('[guardian] req.params:', req.params, '| originalUrl:', req.originalUrl);
        const parsed = listGuardiansSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await guardianService.list(
            params.schoolId,
            params.studentId,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * GET /schools/:schoolId/students/:studentId/guardians/:id
 * Roles: SCHOOL_ADMIN | PRINCIPAL | TEACHER | OFFICE_STAFF
 */
export async function getGuardian(req: Request, res: Response): Promise<void> {
    try {
        const parsed = getGuardianSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await guardianService.getById(
            params.schoolId,
            params.studentId,
            params.id,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * POST /schools/:schoolId/students/:studentId/guardians
 * Roles: SCHOOL_ADMIN | PRINCIPAL | OFFICE_STAFF
 */
export async function createGuardian(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const parsed = createGuardianSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await guardianService.create(
            params.schoolId,
            params.studentId,
            body,
        );
        res.status(201).json({
            success: true,
            message: "Guardian added",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * PATCH /schools/:schoolId/students/:studentId/guardians/:id
 * Roles: SCHOOL_ADMIN | PRINCIPAL | OFFICE_STAFF
 */
export async function updateGuardian(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const parsed = updateGuardianSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await guardianService.update(
            params.schoolId,
            params.studentId,
            params.id,
            body,
        );
        res.status(200).json({
            success: true,
            message: "Guardian updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * DELETE /schools/:schoolId/students/:studentId/guardians/:id
 * Roles: SCHOOL_ADMIN | PRINCIPAL
 */
export async function deleteGuardian(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const parsed = deleteGuardianSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await guardianService.delete(
            params.schoolId,
            params.studentId,
            params.id,
        );
        res.status(200).json({ success: true, message: "Guardian removed" });
    } catch (err) {
        handleError(res, err);
    }
}
