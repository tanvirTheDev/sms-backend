/** @format */

import { Request, Response } from "express";
import {
    studentService,
    guardianService,
    studentAttendanceService,
    promotionService,
    transferCertService,
} from "./services";
import {
    listStudentsSchema,
    getStudentSchema,
    createStudentSchema,
    updateStudentSchema,
    dropStudentSchema,
    generateIdCardSchema,
    getResultCardSchema,
    listGuardiansSchema,
    createGuardianSchema,
    updateGuardianSchema,
    deleteGuardianSchema,
    listStudentAttendanceSchema,
    bulkStudentAttendanceSchema,
    monthlyAttendanceReportSchema,
    bulkPromotionSchema,
    updateGroupSchema,
    getTransferCertSchema,
    createTransferCertSchema,
    updateTransferStatusSchema,
} from "./schema";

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
    const BAD_REQUEST_ERRORS = new Set(["STUDENT_ALREADY_DROPPED"]);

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
// STUDENT CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listStudents(req: Request, res: Response) {
    try {
        const parsed = listStudentsSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const result = await studentService.list(params.schoolId, query ?? {});
        res.status(200).json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getStudent(req: Request, res: Response) {
    try {
        const parsed = getStudentSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await studentService.getById(params.schoolId, params.id);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createStudent(req: Request, res: Response) {
    try {
        const parsed = createStudentSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await studentService.create(params.schoolId, body);
        res.status(201).json({
            success: true,
            message: "Student enrolled",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateStudent(req: Request, res: Response) {
    try {
        const parsed = updateStudentSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await studentService.update(
            params.schoolId,
            params.id,
            body,
        );
        res.status(200).json({
            success: true,
            message: "Student updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function dropStudent(req: Request, res: Response) {
    try {
        const parsed = dropStudentSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        await studentService.drop(params.schoolId, params.id, body);
        res.status(200).json({
            success: true,
            message: "Student marked as dropped",
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function generateIdCard(req: Request, res: Response) {
    try {
        const parsed = generateIdCardSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await studentService.generateIdCard(
            params.schoolId,
            params.id,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getResultCard(req: Request, res: Response) {
    try {
        const parsed = getResultCardSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await studentService.getResultCard(
            params.schoolId,
            params.studentId,
            query.academicYearId,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// GUARDIAN CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listGuardians(req: Request, res: Response) {
    try {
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

export async function createGuardian(req: Request, res: Response) {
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

export async function updateGuardian(req: Request, res: Response) {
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

export async function deleteGuardian(req: Request, res: Response) {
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
        await studentAttendanceService.bulkCreate(params.schoolId, body);
        res.status(200).json({ success: true, message: "Attendance saved" });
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

// ══════════════════════════════════════════════════════════════
// PROMOTION CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function bulkPromote(req: Request, res: Response) {
    try {
        const parsed = bulkPromotionSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const userId = (req as any).user?.id ?? "system";
        await promotionService.bulkPromote(params.schoolId, userId, body);
        res.status(200).json({ success: true, message: "Promotion completed" });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updatePromotionGroup(req: Request, res: Response) {
    try {
        const parsed = updateGroupSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const userId = (req as any).user?.id ?? "system";
        await promotionService.updateGroup(
            params.schoolId,
            userId,
            params.id,
            body,
        );
        res.status(200).json({ success: true, message: "Group updated" });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// TRANSFER CERTIFICATE CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function getTransferCert(req: Request, res: Response) {
    try {
        const parsed = getTransferCertSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await transferCertService.get(
            params.schoolId,
            params.studentId,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createTransferCert(req: Request, res: Response) {
    try {
        const parsed = createTransferCertSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await transferCertService.create(
            params.schoolId,
            params.studentId,
            body,
        );
        res.status(201).json({
            success: true,
            message: "Transfer certificate issued",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateTransferStatus(req: Request, res: Response) {
    try {
        const parsed = updateTransferStatusSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        await transferCertService.updateStatus(
            params.schoolId,
            params.studentId,
            body,
        );
        res.status(200).json({
            success: true,
            message: "Transfer certificate status updated",
        });
    } catch (err) {
        handleError(res, err);
    }
}
