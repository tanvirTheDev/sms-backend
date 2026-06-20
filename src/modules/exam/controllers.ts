/** @format */

import { Request, Response } from "express";
import {
    examScheduleService,
    examResultService,
    resultCardService,
} from "./services";
import {
    listExamSchedulesSchema,
    createExamScheduleSchema,
    updateExamScheduleSchema,
    deleteExamScheduleSchema,
    publishExamScheduleSchema,
    listExamResultsSchema,
    bulkUpsertResultsSchema,
    publishExamResultsSchema,
    getStudentResultCardSchema,
    getExamScheduleSchema,
} from "./schema";

import { getEligibilitySchema } from "./schema";
// import { validationError, handleError } from "../../utils/response";

// ─── Error Handler ──────────────────────────────────────────────

function handleError(res: Response, err: any) {
    const CONFLICT_ERRORS = new Set(["EXAM_SCHEDULE_CONFLICT"]);
    const NOT_FOUND_ERRORS = new Set([
        "EXAM_SCHEDULE_NOT_FOUND",
        "ACADEMIC_YEAR_NOT_FOUND",
        "CLASS_NOT_FOUND",
        "SECTION_NOT_FOUND",
        "STUDENT_NOT_FOUND",
    ]);
    const BAD_REQUEST_ERRORS = new Set([
        "EXAM_SCHEDULE_PUBLISHED",
        "EXAM_SCHEDULE_HAS_RESULTS",
        "EXAM_RESULTS_ALREADY_PUBLISHED",
        "NO_RESULTS_TO_PUBLISH",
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

    // Dynamic prefixed errors from bulk upsert validation
    if (
        err.message?.startsWith("STUDENT_NOT_IN_SECTION:") ||
        err.message?.startsWith("SUBJECT_NOT_FOUND:")
    ) {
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
// EXAM SCHEDULE CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listExamSchedules(req: Request, res: Response) {
    try {
        const parsed = listExamSchedulesSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await examScheduleService.list(
            params.schoolId,
            query ?? {},
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createExamSchedule(req: Request, res: Response) {
    try {
        const parsed = createExamScheduleSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await examScheduleService.create(params.schoolId, body);
        res.status(201).json({
            success: true,
            message: "Exam schedule created",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getExamSchedule(req: Request, res: Response) {
    try {
        const parsed = getExamScheduleSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await examScheduleService.getById(
            params.schoolId,
            params.id,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}
export async function updateExamSchedule(req: Request, res: Response) {
    try {
        const parsed = updateExamScheduleSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await examScheduleService.update(
            params.schoolId,
            params.id,
            body,
        );
        res.status(200).json({
            success: true,
            message: "Exam schedule updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deleteExamSchedule(req: Request, res: Response) {
    try {
        const parsed = deleteExamScheduleSchema.safeParse({
            params: req.params,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await examScheduleService.delete(params.schoolId, params.id);
        res.status(200).json({
            success: true,
            message: "Exam schedule deleted",
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function publishExamSchedule(req: Request, res: Response) {
    try {
        const parsed = publishExamScheduleSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await examScheduleService.publish(
            params.schoolId,
            params.examId,
            body,
        );
        const message = body.isPublished
            ? "Exam schedule published"
            : "Exam schedule unpublished";
        res.status(200).json({ success: true, message, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getExamEligibilityController(
    req: Request,
    res: Response,
) {
    try {
        const parsed = getEligibilitySchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { schoolId, examId } = parsed.data.params;
        const result = await examResultService.checkEligibility(
            schoolId,
            examId,
        );

        res.status(200).json({
            success: true,
            message: "ELIGIBILITY_CHECKED",
            data: result,
        });
    } catch (err) {
        handleError(res, err);
    }
}
// ══════════════════════════════════════════════════════════════
// EXAM RESULT CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listExamResults(req: Request, res: Response) {
    try {
        const parsed = listExamResultsSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await examResultService.list(
            params.schoolId,
            params.examId,
            query ?? {},
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function bulkUpsertResults(req: Request, res: Response) {
    try {
        const parsed = bulkUpsertResultsSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await examResultService.bulkUpsert(
            params.schoolId,
            params.examId,
            body,
        );
        res.status(200).json({ success: true, message: "Results saved", data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function publishExamResults(req: Request, res: Response) {
    try {
        const parsed = publishExamResultsSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await examResultService.publish(
            params.schoolId,
            params.examId,
            body,
        );
        const message = body.isPublished
            ? "Results published"
            : "Results unpublished";
        res.status(200).json({ success: true, message, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// STUDENT RESULT CARD CONTROLLER
// ══════════════════════════════════════════════════════════════

export async function getStudentResultCard(req: Request, res: Response) {
    try {
        const parsed = getStudentResultCardSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await resultCardService.get(
            params.schoolId,
            params.studentId,
            query ?? {},
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}
