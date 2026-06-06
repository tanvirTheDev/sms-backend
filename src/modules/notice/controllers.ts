/** @format */

import { Request, Response } from "express";
import { noticeService } from "./services";
import {
    listNoticesSchema,
    getNoticeSchema,
    createNoticeSchema,
    updateNoticeSchema,
    deleteNoticeSchema,
    publishNoticeSchema,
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
// NOTICE CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listNotices(req: Request, res: Response) {
    try {
        const parsed = listNoticesSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const result = await noticeService.list(params.schoolId, query ?? {});
        res.status(200).json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getNotice(req: Request, res: Response) {
    try {
        const parsed = getNoticeSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await noticeService.getById(params.schoolId, params.id);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createNotice(req: Request, res: Response) {
    try {
        const parsed = createNoticeSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const createdBy = (req as any).user?.id ?? "system";
        const data = await noticeService.create(
            params.schoolId,
            createdBy,
            body,
        );
        res.status(201).json({
            success: true,
            message: "Notice created",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateNotice(req: Request, res: Response) {
    try {
        const parsed = updateNoticeSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await noticeService.update(
            params.schoolId,
            params.id,
            body,
        );
        res.status(200).json({
            success: true,
            message: "Notice updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function publishNotice(req: Request, res: Response) {
    try {
        const parsed = publishNoticeSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await noticeService.publish(
            params.schoolId,
            params.id,
            body,
        );
        const message = body.isPublished
            ? "Notice published"
            : "Notice unpublished";
        res.status(200).json({ success: true, message, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deleteNotice(req: Request, res: Response) {
    try {
        const parsed = deleteNoticeSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await noticeService.delete(params.schoolId, params.id);
        res.status(200).json({ success: true, message: "Notice deleted" });
    } catch (err) {
        handleError(res, err);
    }
}
