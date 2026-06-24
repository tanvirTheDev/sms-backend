/** @format */

import { Router } from "express";
import { authenticate, authorize } from "../../middlewares";
// import dynamicUpload from "../../middleware/upload.middleware";
import {
    listAlbums,
    getAlbum,
    createAlbum,
    updateAlbum,
    deleteAlbum,
    publishAlbum,
    listPhotos,
    addPhotos,
    updatePhoto,
    deletePhoto,
} from "./controllers";
import dynamicUpload from "../../middlewares/multer";

// ══════════════════════════════════════════════════════════════
// ROUTER
// Mounted at: /api/v1/schools/:schoolId/gallery
// ══════════════════════════════════════════════════════════════

const router = Router({ mergeParams: true });

router.use(authenticate);

// ── ALBUMS ────────────────────────────────────────────────────

// GET  /gallery/albums         — list albums (all authenticated roles)
// POST /gallery/albums         — create album (admin/principal only, optional cover)
router
    .route("/albums")
    .get(listAlbums)
    .post(
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        dynamicUpload({ method: "single", fieldName: "coverImage" }),
        createAlbum,
    );

// GET    /gallery/albums/:id   — album with all photos
// PATCH  /gallery/albums/:id   — update album (optional new cover)
// DELETE /gallery/albums/:id   — delete album + cascade photos
router
    .route("/albums/:id")
    .get(getAlbum)
    .patch(
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        dynamicUpload({ method: "single", fieldName: "coverImage" }),
        updateAlbum,
    )
    .delete(authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"), deleteAlbum);

// PATCH /gallery/albums/:id/publish — toggle publish (JSON body only)
router.patch(
    "/albums/:id/publish",
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"),
    publishAlbum,
);

// ── PHOTOS ────────────────────────────────────────────────────

// GET  /gallery/albums/:albumId/photos   — list photos in album
// POST /gallery/albums/:albumId/photos   — upload up to 10 photos at once
router
    .route("/albums/:albumId/photos")
    .get(listPhotos)
    .post(
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        dynamicUpload({ method: "array", fieldName: "photos", maxCount: 10 }),
        addPhotos,
    );

// PATCH  /gallery/albums/:albumId/photos/:id  — update caption / order
// DELETE /gallery/albums/:albumId/photos/:id  — delete photo
router
    .route("/albums/:albumId/photos/:id")
    .patch(
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        updatePhoto,
    )
    .delete(
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "OFFICE_STAFF"),
        deletePhoto,
    );

export default router;
