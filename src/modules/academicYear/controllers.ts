/** @format */

import { Request, Response } from "express";
import { academicYearService, calendarService } from "./academic-year.service";

// ─── Error Handler ─────────────────────────────────────────────

function handleError(res: Response, err: any) {
    const conflictErrors = [
        "ACADEMIC_YEAR_NAME_CONFLICT",
        "ACADEMIC_YEAR_CONFLICT",
        "CALENDAR_ENTRY_CONFLICT",
    ];
    const notFoundErrors = [
        "ACADEMIC_YEAR_NOT_FOUND",
        "CALENDAR_ENTRY_NOT_FOUND",
        "NO_CURRENT_ACADEMIC_YEAR",
    ];

    if (conflictErrors.includes(err.message)) {
        res.status(409).json({ success: false, message: err.message });
        return;
    }
    if (notFoundErrors.includes(err.message)) {
        res.status(404).json({ success: false, message: err.message });
        return;
    }

    console.error(err);
    res.status(500).json({ success: false, message: "Internal server error" });
}

// ══════════════════════════════════════════════════════════════
// ACADEMIC YEAR
// ══════════════════════════════════════════════════════════════

export async function listAcademicYears(req: Request, res: Response) {
    try {
        const data = await academicYearService.list(req.params.schoolId);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getAcademicYear(req: Request, res: Response) {
    try {
        const data = await academicYearService.getById(
            req.params.schoolId,
            req.params.id,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createAcademicYear(req: Request, res: Response) {
    try {
        const data = await academicYearService.create(
            req.params.schoolId,
            req.body,
        );
        res.status(201).json({
            success: true,
            message: "Academic year created",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateAcademicYear(req: Request, res: Response) {
    try {
        const data = await academicYearService.update(
            req.params.schoolId,
            req.params.id,
            req.body,
        );
        res.status(200).json({
            success: true,
            message: "Academic year updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function setCurrentAcademicYear(req: Request, res: Response) {
    try {
        await academicYearService.setCurrent(
            req.params.schoolId,
            req.params.id,
        );
        res.status(200).json({
            success: true,
            message: "Academic year set as current",
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getCurrentAcademicYear(req: Request, res: Response) {
    try {
        const data = await academicYearService.getCurrent(req.params.schoolId);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// CALENDAR
// ══════════════════════════════════════════════════════════════

export async function listCalendar(req: Request, res: Response) {
    try {
        const query = {
            month: req.query.month ? Number(req.query.month) : undefined,
            year: req.query.year ? Number(req.query.year) : undefined,
        };
        const data = await calendarService.list(req.params.schoolId, query);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createCalendarEntry(req: Request, res: Response) {
    try {
        const data = await calendarService.create(
            req.params.schoolId,
            req.body,
        );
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
        const data = await calendarService.update(
            req.params.schoolId,
            req.params.id,
            req.body,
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
        await calendarService.delete(req.params.schoolId, req.params.id);
        res.status(200).json({
            success: true,
            message: "Calendar entry deleted",
        });
    } catch (err) {
        handleError(res, err);
    }
}
