/** @format */

import { z } from "zod";
import { GalleryAlbumType } from "../../generated/prisma/enums";

// ─── Params ───────────────────────────────────────────────────

const schoolIdParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
});

const albumParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
    id: z.string().cuid("Invalid album id"),
});

const photoParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
    albumId: z.string().cuid("Invalid album id"),
    id: z.string().cuid("Invalid photo id"),
});

const albumIdParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
    albumId: z.string().cuid("Invalid album id"),
});

// ─── Query coercers ───────────────────────────────────────────

const pageQuery = z
    .string()
    .optional()
    .default("1")
    .transform((v) => parseInt(v, 10))
    .pipe(z.number().int().min(1));

const limitQuery = z
    .string()
    .optional()
    .default("20")
    .transform((v) => parseInt(v, 10))
    .pipe(z.number().int().min(1).max(100));

const booleanQuery = z
    .string()
    .optional()
    .transform((v) => {
        if (v === "true") return true;
        if (v === "false") return false;
        return undefined;
    });

// ─── Album body ───────────────────────────────────────────────
// coverImage is NOT in body — set by controller after Cloudinary upload

const albumBodyShape = z.object({
    academicYearId: z.string().cuid("Invalid academicYearId").optional(),
    title: z.string().min(2).max(200).trim(),
    description: z.string().max(1000).trim().optional(),
    type: z.nativeEnum(GalleryAlbumType).optional(),
    isPublished: z
        .union([z.boolean(), z.string().transform((v) => v === "true")])
        .optional(),
});

// ─── Photo body (update only — creation comes from upload) ────

const photoUpdateShape = z.object({
    caption: z.string().max(500).trim().optional(),
    orderIndex: z.number().int().min(0).optional(),
});

// ─── Exported schemas ─────────────────────────────────────────

export const listAlbumsSchema = z.object({
    params: schoolIdParams,
    query: z.object({
        page: pageQuery,
        limit: limitQuery,
        academicYearId: z.string().cuid().optional(),
        type: z.nativeEnum(GalleryAlbumType).optional(),
        isPublished: booleanQuery,
    }),
});

export const getAlbumSchema = z.object({
    params: albumParams,
});

export const createAlbumSchema = z.object({
    params: schoolIdParams,
    body: albumBodyShape,
});

export const updateAlbumSchema = z.object({
    params: albumParams,
    body: albumBodyShape.partial().refine((d) => Object.keys(d).length > 0, {
        message: "At least one field must be provided",
    }),
});

export const deleteAlbumSchema = z.object({
    params: albumParams,
});

export const publishAlbumSchema = z.object({
    params: albumParams,
    body: z.object({
        isPublished: z.boolean(),
    }),
});

// ─── Photo schemas ────────────────────────────────────────────

export const listPhotosSchema = z.object({
    params: albumIdParams,
});

export const addPhotosSchema = z.object({
    params: albumIdParams,
    // files come from req.files — no body validation needed for urls
    body: z.object({
        captions: z
            .union([z.string(), z.array(z.string())])
            .optional()
            .transform((v) =>
                v === undefined ? [] : Array.isArray(v) ? v : [v],
            ),
    }),
});

export const updatePhotoSchema = z.object({
    params: photoParams,
    body: photoUpdateShape.refine((d) => Object.keys(d).length > 0, {
        message: "At least one field must be provided",
    }),
});

export const deletePhotoSchema = z.object({
    params: photoParams,
});

// ─── Inferred types ───────────────────────────────────────────

export type CreateAlbumBody = z.infer<typeof createAlbumSchema>["body"];
export type UpdateAlbumBody = z.infer<typeof updateAlbumSchema>["body"];
export type ListAlbumsQuery = z.infer<typeof listAlbumsSchema>["query"];
export type UpdatePhotoBody = z.infer<typeof updatePhotoSchema>["body"];
export type AddPhotosBody = z.infer<typeof addPhotosSchema>["body"];
