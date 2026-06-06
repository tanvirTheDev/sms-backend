/** @format */

import { Request, Response } from "express";
import { subjectService, classSubjectService } from "./services";
import {
    listSubjectsSchema,
    getSubjectSchema,
    createSubjectSchema,
    updateSubjectSchema,
    deleteSubjectSchema,
    listClassSubjectsSchema,
    assignSubjectSchema,
    removeSubjectSchema,
} from "./schema";

// ─── Error Handler ─────────────────────────────────────────────

function handleError(res: Response, err: any) {
    const CONFLICT_ERRORS = new Set([
        "SUBJECT_CONFLICT",
        "SUBJECT_ALREADY_ASSIGNED",
    ]);
    const NOT_FOUND_ERRORS = new Set([
        "SUBJECT_NOT_FOUND",
        "CLASS_NOT_FOUND",
        "TEACHER_NOT_FOUND",
        "CLASS_SUBJECT_NOT_FOUND",
    ]);
    const BAD_REQUEST_ERRORS = new Set([
        "SUBJECT_IN_USE",
        "SUBJECT_HAS_RESULTS",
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

// ─── Validation Helper ─────────────────────────────────────────

function validationError(res: Response, error: any) {
    res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.flatten(),
    });
}

// ══════════════════════════════════════════════════════════════
// SUBJECT
// ══════════════════════════════════════════════════════════════

export async function listSubjects(req: Request, res: Response) {
    try {
        const parsed = listSubjectsSchema.safeParse({
            params: req.params,
            query: req.query,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await subjectService.list(
            params.schoolId,
            query.wing,
            query.subjectGroup,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getSubject(req: Request, res: Response) {
    try {
        const parsed = getSubjectSchema.safeParse({
            params: req.params,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await subjectService.getById(params.schoolId, params.id);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createSubject(req: Request, res: Response) {
    try {
        const parsed = createSubjectSchema.safeParse({
            params: req.params,
            body: req.body,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await subjectService.create(params.schoolId, body);
        res.status(201).json({
            success: true,
            message: "Subject created",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateSubject(req: Request, res: Response) {
    try {
        const parsed = updateSubjectSchema.safeParse({
            params: req.params,
            body: req.body,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await subjectService.update(
            params.schoolId,
            params.id,
            body,
        );
        res.status(200).json({
            success: true,
            message: "Subject updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deleteSubject(req: Request, res: Response) {
    try {
        const parsed = deleteSubjectSchema.safeParse({
            params: req.params,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await subjectService.delete(params.schoolId, params.id);
        res.status(200).json({ success: true, message: "Subject deleted" });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// CLASS SUBJECT
// ══════════════════════════════════════════════════════════════

export async function listClassSubjects(req: Request, res: Response) {
    try {
        const parsed = listClassSubjectsSchema.safeParse({
            params: req.params,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await classSubjectService.list(
            params.schoolId,
            params.classId,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function assignSubject(req: Request, res: Response) {
    try {
        const parsed = assignSubjectSchema.safeParse({
            params: req.params,
            body: req.body,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await classSubjectService.assign(
            params.schoolId,
            params.classId,
            body,
        );
        res.status(201).json({
            success: true,
            message: "Subject assigned to class",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function removeSubject(req: Request, res: Response) {
    try {
        const parsed = removeSubjectSchema.safeParse({
            params: req.params,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await classSubjectService.remove(
            params.schoolId,
            params.classId,
            params.id,
        );
        res.status(200).json({
            success: true,
            message: "Subject removed from class",
        });
    } catch (err) {
        handleError(res, err);
    }
}
