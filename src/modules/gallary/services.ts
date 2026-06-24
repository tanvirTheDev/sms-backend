/** @format */

import { prisma } from "../../lib/prisma";
import type {
    CreateAlbumInput,
    UpdateAlbumInput,
    ListAlbumsQuery,
    UpdatePhotoInput,
    AlbumSummary,
    AlbumDetail,
    PhotoResponse,
} from "./types";

// ─── Select shapes ────────────────────────────────────────────

// ─── Select shapes ────────────────────────────────────────────

const photoSelect = {
    id: true,
    albumId: true,
    url: true,
    caption: true,
    orderIndex: true,
    uploadedBy: true,
    createdAt: true,
};

const albumSummarySelect = {
    id: true,
    schoolId: true,
    academicYearId: true,
    title: true,
    description: true,
    type: true,
    coverImage: true,
    isPublished: true,
    createdBy: true,
    createdAt: true,
    updatedAt: true,
    _count: { select: { photos: true } },
};

const albumDetailSelect = {
    id: true,
    schoolId: true,
    academicYearId: true,
    title: true,
    description: true,
    type: true,
    coverImage: true,
    isPublished: true,
    createdBy: true,
    createdAt: true,
    updatedAt: true,
    photos: {
        select: photoSelect,
        orderBy: [
            // mutable array — no "as const"
            { orderIndex: "asc" as const }, // values still need "as const"
            { createdAt: "asc" as const },
        ],
    },
};

// ─── Guard: album belongs to school ───────────────────────────

async function assertAlbumOwnership(
    albumId: string,
    schoolId: string,
): Promise<void> {
    const album = await prisma.galleryAlbum.findFirst({
        where: { id: albumId, schoolId },
        select: { id: true },
    });
    if (!album) throw "ALBUM_NOT_FOUND";
}

// ─── Guard: photo belongs to album which belongs to school ────

async function assertPhotoOwnership(
    photoId: string,
    albumId: string,
    schoolId: string,
): Promise<void> {
    const photo = await prisma.galleryPhoto.findFirst({
        where: { id: photoId, albumId, album: { schoolId } },
        select: { id: true },
    });
    if (!photo) throw "PHOTO_NOT_FOUND";
}

// ══════════════════════════════════════════════════════════════
// ALBUM SERVICE
// ══════════════════════════════════════════════════════════════

export async function listAlbums(
    schoolId: string,
    query: ListAlbumsQuery,
): Promise<{ data: AlbumSummary[]; meta: object }> {
    const { page, limit, academicYearId, type, isPublished } = query;
    const skip = (page - 1) * limit;

    const where = {
        schoolId,
        ...(academicYearId && { academicYearId }),
        ...(type && { type }),
        ...(isPublished !== undefined && { isPublished }),
    };

    const [data, total] = await Promise.all([
        prisma.galleryAlbum.findMany({
            where,
            select: albumSummarySelect,
            orderBy: { createdAt: "desc" },
            skip,
            take: limit,
        }),
        prisma.galleryAlbum.count({ where }),
    ]);

    return {
        data,
        meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
}

export async function getAlbum(
    schoolId: string,
    albumId: string,
): Promise<AlbumDetail> {
    const album = await prisma.galleryAlbum.findFirst({
        where: { id: albumId, schoolId },
        select: albumDetailSelect,
    });
    if (!album) throw "ALBUM_NOT_FOUND";
    return album;
}

export async function createAlbum(
    schoolId: string,
    createdBy: string,
    input: CreateAlbumInput & { coverImage?: string },
): Promise<AlbumDetail> {
    // Validate academicYearId belongs to school
    if (input.academicYearId) {
        const ay = await prisma.academicYear.findFirst({
            where: { id: input.academicYearId, schoolId },
        });
        if (!ay) throw "ACADEMIC_YEAR_NOT_FOUND";
    }

    return prisma.galleryAlbum.create({
        data: {
            schoolId,
            createdBy,
            academicYearId: input.academicYearId ?? null,
            title: input.title,
            description: input.description ?? null,
            type: input.type ?? "GENERAL",
            coverImage: input.coverImage ?? null,
            isPublished: input.isPublished ?? false,
        },
        select: albumDetailSelect,
    });
}

export async function updateAlbum(
    schoolId: string,
    albumId: string,
    input: UpdateAlbumInput & { coverImage?: string },
): Promise<AlbumDetail> {
    await assertAlbumOwnership(albumId, schoolId);

    if (input.academicYearId) {
        const ay = await prisma.academicYear.findFirst({
            where: { id: input.academicYearId, schoolId },
        });
        if (!ay) throw "ACADEMIC_YEAR_NOT_FOUND";
    }

    return prisma.galleryAlbum.update({
        where: { id: albumId },
        data: {
            ...(input.title !== undefined && { title: input.title }),
            ...(input.description !== undefined && {
                description: input.description,
            }),
            ...(input.type !== undefined && { type: input.type }),
            ...(input.isPublished !== undefined && {
                isPublished: input.isPublished,
            }),
            ...(input.academicYearId !== undefined && {
                academicYearId: input.academicYearId,
            }),
            ...(input.coverImage !== undefined && {
                coverImage: input.coverImage,
            }),
        },
        select: albumDetailSelect,
    });
}

export async function setPublished(
    schoolId: string,
    albumId: string,
    isPublished: boolean,
): Promise<AlbumDetail> {
    await assertAlbumOwnership(albumId, schoolId);

    return prisma.galleryAlbum.update({
        where: { id: albumId },
        data: { isPublished },
        select: albumDetailSelect,
    });
}

export async function deleteAlbum(
    schoolId: string,
    albumId: string,
): Promise<void> {
    await assertAlbumOwnership(albumId, schoolId);
    // GalleryPhoto has onDelete: Cascade so photos are deleted automatically
    await prisma.galleryAlbum.delete({ where: { id: albumId } });
}

// ══════════════════════════════════════════════════════════════
// PHOTO SERVICE
// ══════════════════════════════════════════════════════════════

export async function listPhotos(
    schoolId: string,
    albumId: string,
): Promise<PhotoResponse[]> {
    await assertAlbumOwnership(albumId, schoolId);

    return prisma.galleryPhoto.findMany({
        where: { albumId },
        select: photoSelect,
        orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }],
    });
}

export async function addPhotos(
    schoolId: string,
    albumId: string,
    uploadedBy: string,
    photos: { url: string; caption?: string }[],
): Promise<PhotoResponse[]> {
    await assertAlbumOwnership(albumId, schoolId);

    // Get current max orderIndex so new photos append at the end
    const last = await prisma.galleryPhoto.findFirst({
        where: { albumId },
        orderBy: { orderIndex: "desc" },
        select: { orderIndex: true },
    });
    const startIndex = (last?.orderIndex ?? -1) + 1;

    const created = await prisma.$transaction(
        photos.map((p, i) =>
            prisma.galleryPhoto.create({
                data: {
                    albumId,
                    uploadedBy,
                    url: p.url,
                    caption: p.caption ?? null,
                    orderIndex: startIndex + i,
                },
                select: photoSelect,
            }),
        ),
    );

    // Auto-set cover image if album has none
    await prisma.galleryAlbum.updateMany({
        where: { id: albumId, coverImage: null },
        data: { coverImage: photos[0].url },
    });

    return created;
}

export async function updatePhoto(
    schoolId: string,
    albumId: string,
    photoId: string,
    input: UpdatePhotoInput,
): Promise<PhotoResponse> {
    await assertPhotoOwnership(photoId, albumId, schoolId);

    return prisma.galleryPhoto.update({
        where: { id: photoId },
        data: {
            ...(input.caption !== undefined && { caption: input.caption }),
            ...(input.orderIndex !== undefined && {
                orderIndex: input.orderIndex,
            }),
        },
        select: photoSelect,
    });
}

export async function deletePhoto(
    schoolId: string,
    albumId: string,
    photoId: string,
): Promise<void> {
    await assertPhotoOwnership(photoId, albumId, schoolId);

    const photo = await prisma.galleryPhoto.findUnique({
        where: { id: photoId },
        select: { url: true },
    });

    await prisma.galleryPhoto.delete({ where: { id: photoId } });

    // If this was the cover image, reassign to the next remaining photo
    const album = await prisma.galleryAlbum.findUnique({
        where: { id: albumId },
        select: { coverImage: true },
    });

    if (album?.coverImage === photo?.url) {
        const next = await prisma.galleryPhoto.findFirst({
            where: { albumId },
            orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }],
            select: { url: true },
        });
        await prisma.galleryAlbum.update({
            where: { id: albumId },
            data: { coverImage: next?.url ?? null },
        });
    }
}
