/** @format */
/** @format */

import { Request, Response } from "express";
import { circularService } from "./services";
import {
    listCircularsSchema,
    getCircularSchema,
    createCircularSchema,
    updateCircularSchema,
    deleteCircularSchema,
    publishCircularSchema,
} from "./schema";

// ─── Error Handler ──────────────────────────────────────────────

function handleError(res: Response, err: any) {
    const NOT_FOUND_ERRORS = new Set([
        "NOTICE_NOT_FOUND",
        "CIRCULAR_NOT_FOUND",
        "CLASS_NOT_FOUND",
        "SECTION_NOT_FOUND",
    ]);
    const BAD_REQUEST_ERRORS = new Set([
        "NOTICE_ALREADY_PUBLISHED",
        "CIRCULAR_ALREADY_PUBLISHED",
    ]);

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
// CIRCULAR CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listCirculars(req: Request, res: Response) {
    try {
        const parsed = listCircularsSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const result = await circularService.list(params.schoolId, query ?? {});
        res.status(200).json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getCircular(req: Request, res: Response) {
    try {
        const parsed = getCircularSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await circularService.getById(params.schoolId, params.id);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createCircular(req: Request, res: Response) {
    try {
        const parsed = createCircularSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const createdBy = (req as any).user?.id ?? "system";
        const data = await circularService.create(
            params.schoolId,
            createdBy,
            body,
        );
        res.status(201).json({
            success: true,
            message: "Circular created",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateCircular(req: Request, res: Response) {
    try {
        const parsed = updateCircularSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await circularService.update(
            params.schoolId,
            params.id,
            body,
        );
        res.status(200).json({
            success: true,
            message: "Circular updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function publishCircular(req: Request, res: Response) {
    try {
        const parsed = publishCircularSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await circularService.publish(
            params.schoolId,
            params.id,
            body,
        );
        const message = body.isPublished
            ? "Circular published"
            : "Circular unpublished";
        res.status(200).json({ success: true, message, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deleteCircular(req: Request, res: Response) {
    try {
        const parsed = deleteCircularSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await circularService.delete(params.schoolId, params.id);
        res.status(200).json({ success: true, message: "Circular deleted" });
    } catch (err) {
        handleError(res, err);
    }
}
