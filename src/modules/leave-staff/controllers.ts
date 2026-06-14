/** @format */

import { Request, Response } from "express";
import { leaveService, LEAVE_ERRORS } from "./services";
import {
    listLeavesSchema,
    getLeaveSchema,
    createLeaveSchema,
    reviewLeaveSchema,
    cancelLeaveSchema,
    deleteLeaveSchema,
} from "./schema";

// ─── Error Handler ──────────────────────────────────────────────

function handleError(res: Response, err: any): void {
    const NOT_FOUND_ERRORS = new Set([
        LEAVE_ERRORS.STAFF_NOT_FOUND,
        LEAVE_ERRORS.LEAVE_NOT_FOUND,
    ]);

    const BAD_REQUEST_ERRORS = new Set([
        LEAVE_ERRORS.NOT_PENDING,
        LEAVE_ERRORS.ALREADY_CANCELLED,
        LEAVE_ERRORS.CANNOT_DELETE_NON_PENDING,
        LEAVE_ERRORS.INVALID_DATE_RANGE,
        LEAVE_ERRORS.ONCE_PER_TENURE,
    ]);

    const FORBIDDEN_ERRORS = new Set([LEAVE_ERRORS.NOT_OWN_LEAVE]);

    if (NOT_FOUND_ERRORS.has(err.message)) {
        res.status(404).json({ success: false, message: err.message });
        return;
    }
    if (BAD_REQUEST_ERRORS.has(err.message)) {
        res.status(400).json({ success: false, message: err.message });
        return;
    }
    if (FORBIDDEN_ERRORS.has(err.message)) {
        res.status(403).json({ success: false, message: err.message });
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

// ── Auth helpers ─────────────────────────────────────────────────

function getUser(req: Request): { id: string; role: string } {
    return (req as any).user ?? { id: "system", role: "UNKNOWN" };
}

// ══════════════════════════════════════════════════════════════
// LEAVE CONTROLLERS
// ══════════════════════════════════════════════════════════════

/**
 * GET /schools/:schoolId/staff/:staffId/leaves
 * Query: status?, type?, year?
 * Roles: SCHOOL_ADMIN | PRINCIPAL | the staff member themselves
 */
export async function listLeaves(req: Request, res: Response): Promise<void> {
    try {
        const parsed = listLeavesSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await leaveService.list(
            params.schoolId,
            params.staffId,
            query ?? {},
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * GET /schools/:schoolId/staff/:staffId/leaves/:id
 * Roles: SCHOOL_ADMIN | PRINCIPAL | the staff member themselves
 */
export async function getLeave(req: Request, res: Response): Promise<void> {
    try {
        const parsed = getLeaveSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await leaveService.getById(
            params.schoolId,
            params.staffId,
            params.id,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * POST /schools/:schoolId/staff/:staffId/leaves
 * Staff applies for leave.
 * Roles: SCHOOL_ADMIN | PRINCIPAL | TEACHER | OFFICE_STAFF | LIBRARIAN | ACCOUNTANT
 */
export async function createLeave(req: Request, res: Response): Promise<void> {
    try {
        const parsed = createLeaveSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await leaveService.create(
            params.schoolId,
            params.staffId,
            body,
        );
        res.status(201).json({
            success: true,
            message: "Leave application submitted",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * PATCH /schools/:schoolId/staff/:staffId/leaves/:id/review
 * PRINCIPAL / SCHOOL_ADMIN approves or rejects a leave.
 * Roles: SCHOOL_ADMIN | PRINCIPAL
 */
export async function reviewLeave(req: Request, res: Response): Promise<void> {
    try {
        const parsed = reviewLeaveSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const { id: reviewerId } = getUser(req);

        const data = await leaveService.review(
            params.schoolId,
            params.staffId,
            params.id,
            reviewerId,
            body,
        );
        res.status(200).json({
            success: true,
            message: `Leave application ${body.status.toLowerCase()}`,
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * PATCH /schools/:schoolId/staff/:staffId/leaves/:id/cancel
 * Staff cancels their own PENDING leave application.
 * Roles: SCHOOL_ADMIN | PRINCIPAL | the staff member themselves (enforced in service)
 */
export async function cancelLeave(req: Request, res: Response): Promise<void> {
    try {
        const parsed = cancelLeaveSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const { id: requesterId, role: requesterRole } = getUser(req);

        const data = await leaveService.cancel(
            params.schoolId,
            params.staffId,
            params.id,
            requesterId,
            requesterRole,
            body,
        );
        res.status(200).json({
            success: true,
            message: "Leave application cancelled",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * DELETE /schools/:schoolId/staff/:staffId/leaves/:id
 * Hard-delete — only allowed when the leave is still PENDING, and only
 * by the staff member who owns the leave (or an admin).
 * Roles: SCHOOL_ADMIN | PRINCIPAL | the staff member themselves (enforced in service)
 */
export async function deleteLeave(req: Request, res: Response): Promise<void> {
    try {
        const parsed = deleteLeaveSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const { id: requesterId, role: requesterRole } = getUser(req);

        await leaveService.delete(
            params.schoolId,
            params.staffId,
            params.id,
            requesterId,
            requesterRole,
        );
        res.status(200).json({
            success: true,
            message: "Leave application deleted",
        });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * GET /schools/:schoolId/leaves
 * School-wide view — all leave applications across all staff.
 * Roles: SCHOOL_ADMIN | PRINCIPAL
 */
function normalizeQuery(query: Request["query"]): Record<string, string> {
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(query)) {
        if (typeof value === "string") {
            result[key] = value;
        } else if (Array.isArray(value)) {
            result[key] = String(value[0]);
        }
        // ignore ParsedQs / nested objects — not expected for this schema
    }
    return result;
}

export async function listAllLeaves(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const query = listLeavesSchema.shape.query.safeParse(
            normalizeQuery(req.query),
        );
        if (!query.success) return validationError(res, query.error);

        const schoolId = req.params.schoolId as string;
        const data = await leaveService.listAllForSchool(schoolId, query.data);

        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}
