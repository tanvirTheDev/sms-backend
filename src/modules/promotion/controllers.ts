/** @format */

import { Request, Response } from "express";
import { promotionService, PROMOTION_ERRORS } from "./services";
import {
    listPromotionsSchema,
    getPromotionSchema,
    bulkPromotionSchema,
    updateGroupSchema,
    deletePromotionSchema,
} from "./schema";

// ─── Error Handler ──────────────────────────────────────────────

function handleError(res: Response, err: any): void {
    const NOT_FOUND_ERRORS = new Set([
        PROMOTION_ERRORS.SCHOOL_NOT_FOUND,
        PROMOTION_ERRORS.ACADEMIC_YEAR_NOT_FOUND,
        PROMOTION_ERRORS.SECTION_NOT_FOUND,
        PROMOTION_ERRORS.TO_SECTION_NOT_FOUND,
        PROMOTION_ERRORS.PROMOTION_NOT_FOUND,
    ]);

    const CONFLICT_ERRORS = new Set([PROMOTION_ERRORS.ALREADY_PROMOTED]);

    const BAD_REQUEST_ERRORS = new Set([
        PROMOTION_ERRORS.STUDENT_NOT_IN_SECTION,
        PROMOTION_ERRORS.TO_SECTION_WRONG_SCHOOL,
        PROMOTION_ERRORS.SECTION_ALREADY_PROCESSED,
        PROMOTION_ERRORS.GROUP_LOG_REQUIRED,
        PROMOTION_ERRORS.CANNOT_DELETE_PROMOTED,
    ]);

    if (NOT_FOUND_ERRORS.has(err.message)) {
        res.status(404).json({ success: false, message: err.message });
        return;
    }

    if (CONFLICT_ERRORS.has(err.message)) {
        // Include the conflicting studentIds in the response body so the
        // client can highlight which students are already processed.
        res.status(409).json({
            success: false,
            message: err.message,
            ...(err.studentIds && { studentIds: err.studentIds }),
        });
        return;
    }

    if (BAD_REQUEST_ERRORS.has(err.message)) {
        res.status(400).json({
            success: false,
            message: err.message,
            // Pass through extra context attached to the error (e.g. invalidStudents)
            ...(err.invalidStudents && {
                invalidStudents: err.invalidStudents,
            }),
            ...(err.invalidToSections && {
                invalidToSections: err.invalidToSections,
            }),
        });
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

// ─── Auth Helper ─────────────────────────────────────────────────

function getUser(req: Request): { id: string; role: string } {
    return (req as any).user ?? { id: "system", role: "UNKNOWN" };
}

// ══════════════════════════════════════════════════════════════
// PROMOTION CONTROLLERS
// ══════════════════════════════════════════════════════════════

/**
 * GET /schools/:schoolId/promotions
 * Query: academicYearId?, fromSectionId?, toSectionId?, status?, studentId?
 *
 * Roles: SCHOOL_ADMIN | PRINCIPAL | TEACHER | OFFICE_STAFF
 */
export async function listPromotions(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const parsed = listPromotionsSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await promotionService.list(params.schoolId, query ?? {});
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * GET /schools/:schoolId/promotions/:id
 * Roles: SCHOOL_ADMIN | PRINCIPAL | TEACHER | OFFICE_STAFF
 */
export async function getPromotion(req: Request, res: Response): Promise<void> {
    try {
        const parsed = getPromotionSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await promotionService.getById(params.schoolId, params.id);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * POST /schools/:schoolId/promotions
 * Bulk promote an entire section at year-end.
 *
 * Roles: SCHOOL_ADMIN | PRINCIPAL
 *
 * Request body:
 * {
 *   academicYearId: string,
 *   fromSectionId:  string,
 *   records: [
 *     {
 *       studentId:    string,
 *       status:       "PROMOTED" | "FAILED" | "DROPPED" | "TRANSFERRED" | "DETAINED",
 *       toSectionId?: string,   // required when status === "PROMOTED"
 *       groupAssigned?: SubjectGroup,
 *     }
 *   ]
 * }
 */
export async function bulkPromote(req: Request, res: Response): Promise<void> {
    try {
        const parsed = bulkPromotionSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const { id: userId } = getUser(req);

        const result = await promotionService.bulkPromote(
            params.schoolId,
            userId,
            body,
        );
        res.status(201).json({
            success: true,
            message: `Promotion completed — ${result.processed} student(s) processed`,
            data: result,
        });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * PATCH /schools/:schoolId/promotions/:id/group
 * Override subject group for a single student after promotion.
 * Logged with a mandatory `groupChangeLog` reason.
 *
 * Roles: SCHOOL_ADMIN | PRINCIPAL
 *
 * Request body:
 * {
 *   groupAssigned:  SubjectGroup,
 *   groupChangeLog: string  (min 10 chars — must explain reason)
 * }
 */
export async function updatePromotionGroup(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const parsed = updateGroupSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const { id: userId } = getUser(req);

        const data = await promotionService.updateGroup(
            params.schoolId,
            userId,
            params.id,
            body,
        );
        res.status(200).json({
            success: true,
            message: "Subject group updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

/**
 * DELETE /schools/:schoolId/promotions/:id
 * Delete a promotion record (only FAILED / DETAINED / DROPPED / TRANSFERRED).
 * PROMOTED records cannot be deleted — student section would be inconsistent.
 *
 * Roles: SCHOOL_ADMIN | PRINCIPAL
 */
export async function deletePromotion(
    req: Request,
    res: Response,
): Promise<void> {
    try {
        const parsed = deletePromotionSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await promotionService.delete(params.schoolId, params.id);
        res.status(200).json({
            success: true,
            message: "Promotion record deleted",
        });
    } catch (err) {
        handleError(res, err);
    }
}
