/** @format */

import { Request, Response } from "express";
import { classService, sectionService } from "./services";
import {
    listClassesSchema,
    getClassSchema,
    createClassSchema,
    updateClassSchema,
    deleteClassSchema,
    listSectionsSchema,
    createSectionSchema,
    updateSectionSchema,
    deleteSectionSchema,
} from "./schema";

// ─── Error Handler ─────────────────────────────────────────────

function handleError(res: Response, err: any) {
    const CONFLICT_ERRORS = new Set(["CLASS_CONFLICT", "SECTION_CONFLICT"]);
    const NOT_FOUND_ERRORS = new Set([
        "CLASS_NOT_FOUND",
        "SECTION_NOT_FOUND",
        "WING_NOT_FOUND",
        "ACADEMIC_YEAR_NOT_FOUND",
    ]);
    const BAD_REQUEST_ERRORS = new Set([
        "CLASS_HAS_STUDENTS",
        "SECTION_HAS_STUDENTS",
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
// CLASS
// ══════════════════════════════════════════════════════════════

export async function listClasses(req: Request, res: Response) {
    try {
        const parsed = listClassesSchema.safeParse({
            params: req.params,
            query: req.query,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await classService.list(
            params.schoolId,
            query.academicYearId,
            query.wingId,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getClass(req: Request, res: Response) {
    try {
        const parsed = getClassSchema.safeParse({
            params: req.params,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await classService.getById(params.schoolId, params.id);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createClass(req: Request, res: Response) {
    try {
        const parsed = createClassSchema.safeParse({
            params: req.params,
            body: req.body,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await classService.create(params.schoolId, body);
        res.status(201).json({ success: true, message: "Class created", data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateClass(req: Request, res: Response) {
    try {
        const parsed = updateClassSchema.safeParse({
            params: req.params,
            body: req.body,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await classService.update(
            params.schoolId,
            params.id,
            body,
        );
        res.status(200).json({ success: true, message: "Class updated", data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deleteClass(req: Request, res: Response) {
    try {
        const parsed = deleteClassSchema.safeParse({
            params: req.params,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await classService.delete(params.schoolId, params.id);
        res.status(200).json({ success: true, message: "Class deleted" });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// SECTION
// ══════════════════════════════════════════════════════════════

export async function listSections(req: Request, res: Response) {
    try {
        const parsed = listSectionsSchema.safeParse({
            params: req.params,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await sectionService.list(params.schoolId, params.classId);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createSection(req: Request, res: Response) {
    try {
        const parsed = createSectionSchema.safeParse({
            params: req.params,
            body: req.body,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await sectionService.create(
            params.schoolId,
            params.classId,
            body,
        );
        res.status(201).json({
            success: true,
            message: "Section created",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateSection(req: Request, res: Response) {
    try {
        const parsed = updateSectionSchema.safeParse({
            params: req.params,
            body: req.body,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await sectionService.update(
            params.schoolId,
            params.classId,
            params.id,
            body,
        );
        res.status(200).json({
            success: true,
            message: "Section updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deleteSection(req: Request, res: Response) {
    try {
        const parsed = deleteSectionSchema.safeParse({
            params: req.params,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await sectionService.delete(params.schoolId, params.classId, params.id);
        res.status(200).json({ success: true, message: "Section deleted" });
    } catch (err) {
        handleError(res, err);
    }
}
