/** @format */

import { Request, Response } from "express";
import {
    createCircularSchema,
    updateCircularSchema,
    publishCircularSchema,
    circularParamsSchema,
    listCircularSchema,
} from "./schema";
import * as circularService from "./services";
import uploadToCloudinary from "../../utils/uploadToCloudinary";
import { handleError, validationError } from "../../utils/response";
// import uploadToCloudinary from "../lib/uploadToCloudinary";
// import { validationError, handleError } from "../lib/response";

// ─── Allowed file types for circular attachments ───────────────
const ALLOWED_MIME_TYPES = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "image/jpeg",
    "image/png",
];
const MAX_FILE_SIZE_MB = 5;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

// ─── Helper: validate and upload attached file ─────────────────
async function handleFileUpload(
    file: Express.Multer.File,
    schoolId: string,
): Promise<string> {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
        throw "INVALID_FILE_TYPE";
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
        throw "FILE_TOO_LARGE";
    }

    const { url } = await uploadToCloudinary(
        file.buffer,
        file.originalname,
        `edumanage/schools/${schoolId}/circulars`,
    );

    return url;
}

// ─── POST /schools/:schoolId/circulars ────────────────────────
export async function createCircular(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = createCircularSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    const { params, body } = parsed.data;
    const createdBy = (req as any).user?.id as string;

    try {
        // Upload file if attached
        let fileUrl: string | undefined;
        if (req.file) {
            fileUrl = await handleFileUpload(req.file, params.schoolId);
        }

        const data = await circularService.create(params.schoolId, createdBy, {
            ...body,
            fileUrl,
        });

        res.status(201).json({
            success: true,
            message: "Circular created",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── GET /schools/:schoolId/circulars ─────────────────────────
export async function listCirculars(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = listCircularSchema.safeParse({
        params: req.params,
        query: req.query,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await circularService.list(
            parsed.data.params.schoolId,
            parsed.data.query,
        );
        res.json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── GET /schools/:schoolId/circulars/:id ─────────────────────
export async function getCircular(req: Request, res: Response): Promise<void> {
    const parsed = circularParamsSchema.safeParse({ params: req.params });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await circularService.getById(
            parsed.data.params.schoolId,
            parsed.data.params.id,
        );
        res.json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── PATCH /schools/:schoolId/circulars/:id ───────────────────
export async function updateCircular(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = updateCircularSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    const { params, body } = parsed.data;

    try {
        // Upload new file if provided
        let fileUrl: string | undefined;
        if (req.file) {
            fileUrl = await handleFileUpload(req.file, params.schoolId);
        }

        const data = await circularService.update(params.schoolId, params.id, {
            ...body,
            ...(fileUrl && { fileUrl }), // only override if new file uploaded
        });

        res.json({
            success: true,
            message: "Circular updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── PATCH /schools/:schoolId/circulars/:id/publish ───────────
export async function publishCircular(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = publishCircularSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await circularService.setPublished(
            parsed.data.params.schoolId,
            parsed.data.params.id,
            parsed.data.body.isPublished,
        );

        const action = parsed.data.body.isPublished
            ? "published"
            : "unpublished";
        res.json({ success: true, message: `Circular ${action}`, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── DELETE /schools/:schoolId/circulars/:id ──────────────────
export async function deleteCircular(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = circularParamsSchema.safeParse({ params: req.params });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        await circularService.remove(
            parsed.data.params.schoolId,
            parsed.data.params.id,
        );
        res.json({ success: true, message: "Circular deleted" });
    } catch (err) {
        handleError(res, err);
    }
}
