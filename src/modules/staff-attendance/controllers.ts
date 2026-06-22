/** @format */

import { Request, Response } from "express";
import { staffAttendanceService } from "./services";
import { listStaffAttendanceSchema, bulkStaffAttendanceSchema } from "./schema";
import { AppError } from "../../utils/AppError";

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
// STAFF ATTENDANCE CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listStaffAttendance(req: Request, res: Response) {
    try {
        const parsed = listStaffAttendanceSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await staffAttendanceService.list(params.schoolId, query);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function bulkStaffAttendance(req: Request, res: Response) {
    try {
        const parsed = bulkStaffAttendanceSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const userId = req.user?.userId;
        if (!userId) throw new AppError("UNAUTHORIZED", 401);
        await staffAttendanceService.bulkCreate(params.schoolId, body);
        res.status(200).json({ success: true, message: "Attendance saved" });
    } catch (err) {
        handleError(res, err);
    }
}
