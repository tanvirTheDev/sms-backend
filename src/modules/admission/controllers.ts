/** @format */

import { Request, Response } from "express";
import * as admissionService from "./services";
import {
    listAdmissionsSchema,
    getAdmissionSchema,
    createAdmissionSchema,
    updateAdmissionSchema,
    admitApplicationSchema,
    rejectApplicationSchema,
    cancelApplicationSchema,
} from "./schema";
import uploadToCloudinary from "../../utils/uploadToCloudinary";
import { validationError, handleError } from "../../utils/response";
import { AppError } from "../../utils/AppError";

// ─── Photo upload constraints ─────────────────────────────────

const ALLOWED_PHOTO_MIMES = new Set(["image/jpeg", "image/jpg", "image/png"]);
const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

async function uploadPhoto(
    file: Express.Multer.File,
    schoolId: string,
): Promise<string> {
    if (!ALLOWED_PHOTO_MIMES.has(file.mimetype))
        throw new AppError("INVALID_FILE_TYPE", 400);
    if (file.size > MAX_PHOTO_BYTES) throw new AppError("FILE_TOO_LARGE", 400);

    const { url } = await uploadToCloudinary(
        file.buffer,
        file.originalname,
        `edumanage/schools/${schoolId}/admissions/photos`,
    );

    return url;
}

// ══════════════════════════════════════════════════════════════
// CONTROLLERS
// ══════════════════════════════════════════════════════════════

// ─── GET /schools/:schoolId/admissions ───────────────────────

export async function listAdmissions(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = listAdmissionsSchema.safeParse({
        params: req.params,
        query: req.query,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const result = await admissionService.list(
            parsed.data.params.schoolId,
            parsed.data.query,
        );
        res.json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── GET /schools/:schoolId/admissions/:id ───────────────────

export async function getAdmission(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = getAdmissionSchema.safeParse({ params: req.params });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await admissionService.getById(
            parsed.data.params.schoolId,
            parsed.data.params.id,
        );
        res.json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── POST /schools/:schoolId/admissions ──────────────────────
// Accepts multipart/form-data so a photo can be attached.

export async function createAdmission(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = createAdmissionSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    const { params, body } = parsed.data;

    try {
        let photo: string | undefined;
        if (req.file) {
            photo = await uploadPhoto(req.file, params.schoolId);
        }

        const data = await admissionService.create(params.schoolId, {
            ...body,
            photo,
        });

        res.status(201).json({
            success: true,
            message: "Admission application submitted",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── PATCH /schools/:schoolId/admissions/:id ─────────────────

export async function updateAdmission(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = updateAdmissionSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    const { params, body } = parsed.data;

    try {
        let photo: string | undefined;
        if (req.file) {
            photo = await uploadPhoto(req.file, params.schoolId);
        }

        const data = await admissionService.update(params.schoolId, params.id, {
            ...body,
            ...(photo !== undefined && { photo }),
        });

        res.json({ success: true, message: "Application updated", data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── DELETE /schools/:schoolId/admissions/:id ────────────────
// Cancel an application — only while still APPLIED.

export async function cancelAdmission(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = cancelApplicationSchema.safeParse({ params: req.params });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        await admissionService.cancel(
            parsed.data.params.schoolId,
            parsed.data.params.id,
        );
        res.json({ success: true, message: "Application cancelled" });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── POST /schools/:schoolId/admissions/:id/reject ───────────

export async function rejectAdmission(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = rejectApplicationSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await admissionService.reject(
            parsed.data.params.schoolId,
            parsed.data.params.id,
            parsed.data.body,
        );
        res.json({ success: true, message: "Application rejected", data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── POST /schools/:schoolId/admissions/:id/admit ────────────
// Converts an APPLIED application into an enrolled Student.

export async function admitApplication(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = admitApplicationSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await admissionService.admit(
            parsed.data.params.schoolId,
            parsed.data.params.id,
            parsed.data.body,
        );
        res.json({ success: true, message: "Student admitted", data });
    } catch (err) {
        handleError(res, err);
    }
}
