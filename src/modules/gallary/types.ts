/** @format */

import { GalleryAlbumType } from "../../generated/prisma/enums";

// ─── Album ────────────────────────────────────────────────────

export interface CreateAlbumInput {
    academicYearId?: string;
    title: string;
    description?: string;
    type?: GalleryAlbumType;
    isPublished?: boolean;
    // coverImage — set by controller after Cloudinary upload
}

export interface UpdateAlbumInput {
    academicYearId?: string;
    title?: string;
    description?: string;
    type?: GalleryAlbumType;
    isPublished?: boolean;
    // coverImage — set by controller after Cloudinary upload
}

export interface ListAlbumsQuery {
    page: number;
    limit: number;
    academicYearId?: string;
    type?: GalleryAlbumType;
    isPublished?: boolean;
}

// ─── Photo ────────────────────────────────────────────────────

export interface UpdatePhotoInput {
    caption?: string;
    orderIndex?: number;
}

// ─── Response shapes ──────────────────────────────────────────

export interface PhotoResponse {
    id: string;
    albumId: string;
    url: string;
    caption: string | null;
    orderIndex: number;
    uploadedBy: string;
    createdAt: Date;
}

export interface AlbumSummary {
    id: string;
    schoolId: string;
    academicYearId: string | null;
    title: string;
    description: string | null;
    type: GalleryAlbumType;
    coverImage: string | null;
    isPublished: boolean;
    createdBy: string;
    createdAt: Date;
    updatedAt: Date;
    _count: { photos: number };
}

export interface AlbumDetail extends Omit<AlbumSummary, "_count"> {
    photos: PhotoResponse[];
}
