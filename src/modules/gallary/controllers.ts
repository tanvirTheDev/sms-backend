/** @format */

import { Request, Response } from "express";
import * as galleryService from "./services";
import {
    listAlbumsSchema,
    getAlbumSchema,
    createAlbumSchema,
    updateAlbumSchema,
    deleteAlbumSchema,
    publishAlbumSchema,
    listPhotosSchema,
    addPhotosSchema,
    updatePhotoSchema,
    deletePhotoSchema,
} from "./schema";
import uploadToCloudinary from "../../utils/uploadToCloudinary";
import { handleError, validationError } from "../../utils/response";
// import uploadToCloudinary from "../../lib/uploadToCloudinary";
// import { validationError, handleError } from "../../lib/response";

// ─── Error map ────────────────────────────────────────────────

const ERROR_MAP: Record<string, { status: number; message: string }> = {
    ALBUM_NOT_FOUND: { status: 404, message: "Album not found" },
    PHOTO_NOT_FOUND: { status: 404, message: "Photo not found" },
    ACADEMIC_YEAR_NOT_FOUND: {
        status: 404,
        message: "Academic year not found",
    },
    INVALID_FILE_TYPE: {
        status: 400,
        message: "Images must be JPG, JPEG, PNG, or WEBP",
    },
    FILE_TOO_LARGE: { status: 400, message: "Each image must not exceed 5 MB" },
    NO_FILES_UPLOADED: {
        status: 400,
        message: "At least one image is required",
    },
};

// ─── Upload constraints ───────────────────────────────────────

const ALLOWED_PHOTO_MIMES = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
]);
const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB per photo
const MAX_PHOTOS_PER_UPLOAD = 10;

// ─── Upload helper ────────────────────────────────────────────

async function uploadPhoto(
    file: Express.Multer.File,
    schoolId: string,
): Promise<string> {
    if (!ALLOWED_PHOTO_MIMES.has(file.mimetype)) throw "INVALID_FILE_TYPE";
    if (file.size > MAX_PHOTO_BYTES) throw "FILE_TOO_LARGE";

    const { url } = await uploadToCloudinary(
        file.buffer,
        file.originalname,
        `edumanage/schools/${schoolId}/gallery`,
    );

    return url;
}

// ─── Typed req helpers ────────────────────────────────────────

function userId(req: Request): string {
    return (req as any).user?.id as string;
}

// ══════════════════════════════════════════════════════════════
// ALBUM CONTROLLERS
// ══════════════════════════════════════════════════════════════

// ─── GET /schools/:schoolId/gallery/albums ────────────────────

export async function listAlbums(req: Request, res: Response): Promise<void> {
    const parsed = listAlbumsSchema.safeParse({
        params: req.params,
        query: req.query,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const result = await galleryService.listAlbums(
            parsed.data.params.schoolId,
            parsed.data.query,
        );
        res.json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── GET /schools/:schoolId/gallery/albums/:id ────────────────

export async function getAlbum(req: Request, res: Response): Promise<void> {
    const parsed = getAlbumSchema.safeParse({ params: req.params });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await galleryService.getAlbum(
            parsed.data.params.schoolId,
            parsed.data.params.id,
        );
        res.json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── POST /schools/:schoolId/gallery/albums ───────────────────
// Optional cover image upload via multipart/form-data

export async function createAlbum(req: Request, res: Response): Promise<void> {
    const parsed = createAlbumSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    const { params, body } = parsed.data;

    try {
        let coverImage: string | undefined;
        if (req.file) {
            coverImage = await uploadPhoto(req.file, params.schoolId);
        }

        const data = await galleryService.createAlbum(
            params.schoolId,
            userId(req),
            { ...body, coverImage },
        );

        res.status(201).json({ success: true, message: "Album created", data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── PATCH /schools/:schoolId/gallery/albums/:id ──────────────

export async function updateAlbum(req: Request, res: Response): Promise<void> {
    const parsed = updateAlbumSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    const { params, body } = parsed.data;

    try {
        let coverImage: string | undefined;
        if (req.file) {
            coverImage = await uploadPhoto(req.file, params.schoolId);
        }

        const data = await galleryService.updateAlbum(
            params.schoolId,
            params.id,
            { ...body, ...(coverImage && { coverImage }) },
        );

        res.json({ success: true, message: "Album updated", data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── PATCH /schools/:schoolId/gallery/albums/:id/publish ──────

export async function publishAlbum(req: Request, res: Response): Promise<void> {
    const parsed = publishAlbumSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await galleryService.setPublished(
            parsed.data.params.schoolId,
            parsed.data.params.id,
            parsed.data.body.isPublished,
        );
        const action = parsed.data.body.isPublished
            ? "published"
            : "unpublished";
        res.json({ success: true, message: `Album ${action}`, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── DELETE /schools/:schoolId/gallery/albums/:id ─────────────

export async function deleteAlbum(req: Request, res: Response): Promise<void> {
    const parsed = deleteAlbumSchema.safeParse({ params: req.params });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        await galleryService.deleteAlbum(
            parsed.data.params.schoolId,
            parsed.data.params.id,
        );
        res.json({ success: true, message: "Album and all photos deleted" });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// PHOTO CONTROLLERS
// ══════════════════════════════════════════════════════════════

// ─── GET /schools/:schoolId/gallery/albums/:albumId/photos ────

export async function listPhotos(req: Request, res: Response): Promise<void> {
    const parsed = listPhotosSchema.safeParse({ params: req.params });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await galleryService.listPhotos(
            parsed.data.params.schoolId,
            parsed.data.params.albumId,
        );
        res.json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── POST /schools/:schoolId/gallery/albums/:albumId/photos ───
// Accepts up to 10 images in one request via upload.array("photos", 10)

export async function addPhotos(req: Request, res: Response): Promise<void> {
    const parsed = addPhotosSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    const { params, body } = parsed.data;
    const files = req.files as Express.Multer.File[] | undefined;

    if (!files || files.length === 0) {
        res.status(400).json({
            success: false,
            message: ERROR_MAP.NO_FILES_UPLOADED.message,
        });
        return;
    }

    try {
        // Upload all files to Cloudinary — validate each before any upload
        // so we fail fast on the first bad file rather than uploading half
        for (const file of files) {
            if (!ALLOWED_PHOTO_MIMES.has(file.mimetype))
                throw "INVALID_FILE_TYPE";
            if (file.size > MAX_PHOTO_BYTES) throw "FILE_TOO_LARGE";
        }

        const uploadedUrls = await Promise.all(
            files.map((file) =>
                uploadToCloudinary(
                    file.buffer,
                    file.originalname,
                    `edumanage/schools/${params.schoolId}/gallery`,
                ).then((r) => r.url),
            ),
        );

        // Pair urls with optional captions (captions[0] → files[0] etc.)
        const photos = uploadedUrls.map((url, i) => ({
            url,
            caption: body.captions[i] ?? undefined,
        }));

        const data = await galleryService.addPhotos(
            params.schoolId,
            params.albumId,
            userId(req),
            photos,
        );

        res.status(201).json({
            success: true,
            message: `${data.length} photo(s) added`,
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── PATCH /schools/:schoolId/gallery/albums/:albumId/photos/:id

export async function updatePhoto(req: Request, res: Response): Promise<void> {
    const parsed = updatePhotoSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await galleryService.updatePhoto(
            parsed.data.params.schoolId,
            parsed.data.params.albumId,
            parsed.data.params.id,
            parsed.data.body,
        );
        res.json({ success: true, message: "Photo updated", data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── DELETE /schools/:schoolId/gallery/albums/:albumId/photos/:id

export async function deletePhoto(req: Request, res: Response): Promise<void> {
    const parsed = deletePhotoSchema.safeParse({ params: req.params });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        await galleryService.deletePhoto(
            parsed.data.params.schoolId,
            parsed.data.params.albumId,
            parsed.data.params.id,
        );
        res.json({ success: true, message: "Photo deleted" });
    } catch (err) {
        handleError(res, err);
    }
}
