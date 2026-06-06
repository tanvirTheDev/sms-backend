/** @format */

import { Request, Response } from "express";
import {
    staffService,
    serviceBookService,
    staffAttendanceService,
    leaveService,
    salaryService,
} from "./services";
import {
    listStaffSchema,
    getStaffSchema,
    createStaffSchema,
    updateStaffSchema,
    deactivateStaffSchema,
    listServiceBookSchema,
    createServiceBookEntrySchema,
    updateServiceBookEntrySchema,
    deleteServiceBookEntrySchema,
    listStaffAttendanceSchema,
    bulkStaffAttendanceSchema,
    listLeaveSchema,
    createLeaveSchema,
    reviewLeaveSchema,
    listSalarySchema,
    createSalaryRecordSchema,
    updateSalaryRecordSchema,
    getSalarySlipSchema,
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
// STAFF CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listStaff(req: Request, res: Response) {
    try {
        const parsed = listStaffSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const result = await staffService.list(params.schoolId, query ?? {});
        res.status(200).json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getStaff(req: Request, res: Response) {
    try {
        const parsed = getStaffSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await staffService.getById(params.schoolId, params.id);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createStaff(req: Request, res: Response) {
    try {
        const parsed = createStaffSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await staffService.create(params.schoolId, body);
        res.status(201).json({ success: true, message: "Staff created", data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateStaff(req: Request, res: Response) {
    try {
        const parsed = updateStaffSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await staffService.update(
            params.schoolId,
            params.id,
            body,
        );
        res.status(200).json({ success: true, message: "Staff updated", data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deactivateStaff(req: Request, res: Response) {
    try {
        const parsed = deactivateStaffSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await staffService.deactivate(params.schoolId, params.id);
        res.status(200).json({ success: true, message: "Staff deactivated" });
    } catch (err) {
        handleError(res, err);
    }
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

        const { params, body } = parsed.data;
        const data = await serviceBookService.create(
            params.schoolId,
            params.staffId,
            body,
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
        await staffAttendanceService.bulkCreate(params.schoolId, body);
        res.status(200).json({ success: true, message: "Attendance saved" });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// LEAVE CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listLeave(req: Request, res: Response) {
    try {
        const parsed = listLeaveSchema.safeParse({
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

export async function createLeave(req: Request, res: Response) {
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

export async function reviewLeave(req: Request, res: Response) {
    try {
        const parsed = reviewLeaveSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const reviewerId = (req as any).user?.id ?? "system";
        const data = await leaveService.review(
            params.schoolId,
            params.staffId,
            params.id,
            reviewerId,
            body,
        );
        res.status(200).json({
            success: true,
            message: `Leave ${body.status.toLowerCase()}`,
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// SALARY CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listSalary(req: Request, res: Response) {
    try {
        const parsed = listSalarySchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await salaryService.list(params.schoolId, query ?? {});
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createSalaryRecord(req: Request, res: Response) {
    try {
        const parsed = createSalaryRecordSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await salaryService.create(params.schoolId, body);
        res.status(201).json({
            success: true,
            message: "Salary record created",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateSalaryRecord(req: Request, res: Response) {
    try {
        const parsed = updateSalaryRecordSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await salaryService.update(
            params.schoolId,
            params.id,
            body,
        );
        res.status(200).json({
            success: true,
            message: "Salary record updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getSalarySlip(req: Request, res: Response) {
    try {
        const parsed = getSalarySlipSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await salaryService.getSalarySlip(
            params.schoolId,
            params.id,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}
