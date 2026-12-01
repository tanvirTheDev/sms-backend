/** @format */
/** @format */

import { Request, Response } from "express";
import { studentAttendanceService } from "./services";
import {
    listStudentAttendanceSchema,
    bulkStudentAttendanceSchema,
    monthlyAttendanceReportSchema,
    scanQrSchema,
} from "./schema";
import { AppError } from "../../utils/AppError";

// ─── Error Handler ──────────────────────────────────────────────

function handleError(res: Response, err: any) {
    const CONFLICT_ERRORS = new Set([
        "STUDENT_ID_CONFLICT",
        "TRANSFER_CERTIFICATE_CONFLICT",
    ]);
    const NOT_FOUND_ERRORS = new Set([
        "STUDENT_NOT_FOUND",
        "SECTION_NOT_FOUND",
        "GUARDIAN_NOT_FOUND",
        "PROMOTION_NOT_FOUND",
        "TRANSFER_CERTIFICATE_NOT_FOUND",
    ]);
    const BAD_REQUEST_ERRORS = new Set([
        "STUDENT_ALREADY_DROPPED",
        "QR_INVALID",
        "QR_REVOKED",
        "QR_EXPIRED",
        "QR_NOT_ENABLED",
        "QR_ALREADY_COMPLETED",
        "QR_DUPLICATE_SCAN",
        "QR_SELF_ONLY",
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
// STUDENT ATTENDANCE CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listStudentAttendance(req: Request, res: Response) {
    try {
        const parsed = listStudentAttendanceSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await studentAttendanceService.list(
            params.schoolId,
            query,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function bulkStudentAttendance(req: Request, res: Response) {
    try {
        const parsed = bulkStudentAttendanceSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const userId = req.user?.userId;
        if (!userId) throw new AppError("UNAUTHORIZED", 401);
        await studentAttendanceService.bulkCreate(
            params.schoolId,
            userId,
            body,
        );
        res.status(200).json({ success: true, message: "Attendance saved" });
    } catch (err) {
        handleError(res, err);
    }
}

export async function scanQrAttendance(req: Request, res: Response) {
    try {
        const parsed = scanQrSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const user = req.user;
        if (!user) throw new AppError("UNAUTHORIZED", 401);

        const data = await studentAttendanceService.scanQr(
            parsed.data.params.schoolId,
            { userId: user.userId, role: user.role },
            parsed.data.body.payload,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function monthlyAttendanceReport(req: Request, res: Response) {
    try {
        const parsed = monthlyAttendanceReportSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await studentAttendanceService.monthlyReport(
            params.schoolId,
            query.sectionId,
            query.month,
            query.year,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}
