/** @format */

import { Request, Response } from "express";
import * as studentService from "./services";
import {
    listStudentsSchema,
    getStudentSchema,
    createStudentSchema,
    updateStudentSchema,
    dropStudentSchema,
    generateIdCardSchema,
    getStudentQrSchema,
    bulkIdCardSchema,
} from "./schema";
import uploadToCloudinary from "../../utils/uploadToCloudinary";
import { validationError, handleError } from "../../utils/response";

// ─── Error map ────────────────────────────────────────────────

const ERROR_MAP: Record<string, { status: number; message: string }> = {
    STUDENT_NOT_FOUND: { status: 404, message: "Student not found" },
    SECTION_NOT_FOUND: { status: 404, message: "Section not found" },
    SCHOOL_NOT_FOUND: { status: 404, message: "School not found" },
    STUDENT_ALREADY_DROPPED: {
        status: 400,
        message: "Student is already dropped",
    },
    STUDENT_ID_CONFLICT: { status: 409, message: "Student ID already exists" },
    INVALID_FILE_TYPE: {
        status: 400,
        message: "Photo must be JPG, JPEG, or PNG",
    },
    FILE_TOO_LARGE: { status: 400, message: "Photo must not exceed 2 MB" },
    NO_STUDENTS_IN_SECTION: {
        status: 404,
        message: "No active students found in this section",
    },
};

// ─── Photo upload constraints ─────────────────────────────────
// Student photos: images only, smaller size limit than documents

const ALLOWED_PHOTO_MIMES = new Set(["image/jpeg", "image/jpg", "image/png"]);
const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

async function uploadPhoto(
    file: Express.Multer.File,
    schoolId: string,
): Promise<string> {
    if (!ALLOWED_PHOTO_MIMES.has(file.mimetype)) throw "INVALID_FILE_TYPE";
    if (file.size > MAX_PHOTO_BYTES) throw "FILE_TOO_LARGE";

    const { url } = await uploadToCloudinary(
        file.buffer,
        file.originalname,
        `edumanage/schools/${schoolId}/students/photos`,
    );

    return url;
}

// ══════════════════════════════════════════════════════════════
// CONTROLLERS
// ══════════════════════════════════════════════════════════════

// ─── GET /schools/:schoolId/students ─────────────────────────

export async function listStudents(req: Request, res: Response): Promise<void> {
    const parsed = listStudentsSchema.safeParse({
        params: req.params,
        query: req.query,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const result = await studentService.list(
            parsed.data.params.schoolId,
            parsed.data.query,
        );
        res.json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── GET /schools/:schoolId/students/:id ─────────────────────

export async function getStudent(req: Request, res: Response): Promise<void> {
    const parsed = getStudentSchema.safeParse({ params: req.params });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await studentService.getById(
            parsed.data.params.schoolId,
            parsed.data.params.id,
        );
        res.json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── POST /schools/:schoolId/students ────────────────────────
// Accepts multipart/form-data so the student photo can be
// uploaded in the same request as enrollment fields.

export async function createStudent(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = createStudentSchema.safeParse({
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

        const data = await studentService.create(params.schoolId, {
            ...body,
            photo,
        });

        res.status(201).json({
            success: true,
            message: "Student enrolled",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── PATCH /schools/:schoolId/students/:id ───────────────────

export async function updateStudent(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = updateStudentSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    const { params, body } = parsed.data;

    try {
        // Upload new photo only if provided
        let photo: string | undefined;
        if (req.file) {
            photo = await uploadPhoto(req.file, params.schoolId);
        }

        const data = await studentService.update(params.schoolId, params.id, {
            ...body,
            ...(photo !== undefined && { photo }),
        });

        res.json({ success: true, message: "Student updated", data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── DELETE /schools/:schoolId/students/:id ──────────────────
// Soft delete — marks as dropped, not a hard DELETE

export async function dropStudent(req: Request, res: Response): Promise<void> {
    const parsed = dropStudentSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        await studentService.drop(
            parsed.data.params.schoolId,
            parsed.data.params.id,
            parsed.data.body,
        );
        res.json({ success: true, message: "Student marked as dropped" });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── POST /schools/:schoolId/students/:id/id-card ────────────

export async function generateIdCard(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = generateIdCardSchema.safeParse({ params: req.params });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await studentService.generateIdCard(
            parsed.data.params.schoolId,
            parsed.data.params.id,
        );
        res.json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── GET /schools/:schoolId/students/id-cards/bulk?sectionId= ─

export async function bulkGenerateIdCards(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = bulkIdCardSchema.safeParse({
        params: req.params,
        query: req.query,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await studentService.bulkGenerateIdCards(
            parsed.data.params.schoolId,
            parsed.data.query.sectionId,
        );
        res.json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── GET /schools/:schoolId/students/:id/qr ────────────────────

export async function getStudentQr(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = getStudentQrSchema.safeParse({ params: req.params });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await studentService.getStudentQr(
            parsed.data.params.schoolId,
            parsed.data.params.id,
        );
        res.json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}
