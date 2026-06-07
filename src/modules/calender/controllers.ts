/** @format */

import { Request, Response } from "express";
import { calendarService } from "./services";
import {
    listCalendarSchema,
    createCalendarEntrySchema,
    updateCalendarEntrySchema,
    deleteCalendarEntrySchema,
} from "./schema";

// ─── Error Handler ─────────────────────────────────────────────

function handleError(res: Response, err: any) {
    const CONFLICT_ERRORS = new Set([
        "ACADEMIC_YEAR_NAME_CONFLICT",
        "ACADEMIC_YEAR_CONFLICT",
        "CALENDAR_ENTRY_CONFLICT",
    ]);
    const NOT_FOUND_ERRORS = new Set([
        "ACADEMIC_YEAR_NOT_FOUND",
        "CALENDAR_ENTRY_NOT_FOUND",
        "NO_CURRENT_ACADEMIC_YEAR",
    ]);

    if (CONFLICT_ERRORS.has(err.message)) {
        res.status(409).json({ success: false, message: err.message });
        return;
    }
    if (NOT_FOUND_ERRORS.has(err.message)) {
        res.status(404).json({ success: false, message: err.message });
        return;
    }

    console.error(err);
    res.status(500).json({ success: false, message: "Internal server error" });
}

// ─── Validation Helper ─────────────────────────────────────────

function validationError(res: Response, error: any) {
    res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.flatten(),
    });
}

// ══════════════════════════════════════════════════════════════
// CALENDAR
// ══════════════════════════════════════════════════════════════

export async function listCalendar(req: Request, res: Response) {
    try {
        const parsed = listCalendarSchema.safeParse({
            params: req.params,
            query: req.query,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await calendarService.list(params.schoolId, query);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createCalendarEntry(req: Request, res: Response) {
    try {
        const parsed = createCalendarEntrySchema.safeParse({
            params: req.params,
            body: req.body,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await calendarService.create(params.schoolId, body);
        res.status(201).json({
            success: true,
            message: "Calendar entry added",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateCalendarEntry(req: Request, res: Response) {
    try {
        const parsed = updateCalendarEntrySchema.safeParse({
            params: req.params,
            body: req.body,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await calendarService.update(
            params.schoolId,
            params.id,
            body,
        );
        res.status(200).json({
            success: true,
            message: "Calendar entry updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deleteCalendarEntry(req: Request, res: Response) {
    try {
        const parsed = deleteCalendarEntrySchema.safeParse({
            params: req.params,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await calendarService.delete(params.schoolId, params.id);
        res.status(200).json({
            success: true,
            message: "Calendar entry deleted",
        });
    } catch (err) {
        handleError(res, err);
    }
}
