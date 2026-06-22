/** @format */

import { Request, Response } from "express";
import { serviceBookService } from "./services";
import {
    listServiceBookSchema,
    createServiceBookEntrySchema,
    updateServiceBookEntrySchema,
    deleteServiceBookEntrySchema,
} from "./schema";

// ─── Error Handler ──────────────────────────────────────────────

function handleError(res: Response, err: any) {
    const CONFLICT_ERRORS = new Set([
        "PHONE_CONFLICT",
        "EMAIL_CONFLICT",
        "EMPLOYEE_ID_CONFLICT",
        "SALARY_RECORD_CONFLICT",
    ]);
    const NOT_FOUND_ERRORS = new Set([
        "STAFF_NOT_FOUND",
        "SERVICE_BOOK_ENTRY_NOT_FOUND",
        "LEAVE_NOT_FOUND",
        "SALARY_RECORD_NOT_FOUND",
        "ACADEMIC_YEAR_NOT_FOUND",
    ]);
    const BAD_REQUEST_ERRORS = new Set([
        "STAFF_ALREADY_INACTIVE",
        "LEAVE_ALREADY_REVIEWED",
    ]);
    const FORBIDDEN_ERRORS = new Set(["FORBIDDEN"]);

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
    if (FORBIDDEN_ERRORS.has(err.message)) {
        res.status(403).json({ success: false, message: err.message });
        return;
    }

    // STAFF_NOT_FOUND embedded in bulk attendance error
    if (err.message?.startsWith("STAFF_NOT_FOUND:")) {
        res.status(404).json({ success: false, message: err.message });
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
// SERVICE BOOK CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listServiceBook(req: Request, res: Response) {
    try {
        const parsed = listServiceBookSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await serviceBookService.list(
            params.schoolId,
            params.staffId,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createServiceBookEntry(req: Request, res: Response) {
    try {
        const parsed = createServiceBookEntrySchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        // attachment is optional on create — not every entry (e.g. a
        // verbal disciplinary note) has a document to scan.
        const { params, body } = parsed.data;
        const data = await serviceBookService.create(
            params.schoolId,
            params.staffId,
            body,
            req.file,
        );
        res.status(201).json({
            success: true,
            message: "Service book entry added",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateServiceBookEntry(req: Request, res: Response) {
    try {
        const parsed = updateServiceBookEntrySchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await serviceBookService.update(
            params.schoolId,
            params.staffId,
            params.id,
            body,
            req.file,
        );
        res.status(200).json({
            success: true,
            message: "Service book entry updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deleteServiceBookEntry(req: Request, res: Response) {
    try {
        const parsed = deleteServiceBookEntrySchema.safeParse({
            params: req.params,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await serviceBookService.delete(
            params.schoolId,
            params.staffId,
            params.id,
        );
        res.status(200).json({
            success: true,
            message: "Service book entry deleted",
        });
    } catch (err) {
        handleError(res, err);
    }
}
