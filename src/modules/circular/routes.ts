/** @format */

import { Router } from "express";
import multer from "multer";
import { authenticate, authorize } from "../../middlewares";

import { ipnController } from "../payments/controllers";
import {
    createCircular,
    deleteCircular,
    getCircular,
    listCirculars,
    publishCircular,
    updateCircular,
} from "./controllers";

const router = Router({ mergeParams: true });

// ─── Multer — memory storage, 5 MB cap ────────────────────────
// Actual mime/size validation happens inside the controller
// so we get a proper JSON error response instead of multer's default throw.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 6 * 1024 * 1024 }, // 6 MB hard cap at transport layer
});

router.use(authenticate);

// ── GET    /schools/:schoolId/circulars
router.get("/", listCirculars);

// ── POST   /schools/:schoolId/circulars
// upload.single("file") — field name must be "file" in the multipart form
router.post(
    "/",
    authorize("SCHOOL_ADMIN", "PRINCIPAL", "SUPER_ADMIN"),
    upload.single("file"),
    createCircular,
);

// ── GET    /schools/:schoolId/circulars/:id
router.get("/:id", getCircular);

// ── PATCH  /schools/:schoolId/circulars/:id
router.patch(
    "/:id",
    authorize("SCHOOL_ADMIN", "PRINCIPAL", "SUPER_ADMIN"),
    upload.single("file"),
    updateCircular,
);

// ── PATCH  /schools/:schoolId/circulars/:id/publish
// Separate endpoint — JSON body only, no file upload
router.patch(
    "/:id/publish",
    authorize("SCHOOL_ADMIN", "PRINCIPAL", "SUPER_ADMIN"),
    publishCircular,
);

// ── DELETE /schools/:schoolId/circulars/:id
router.delete(
    "/:id",
    authorize("SCHOOL_ADMIN", "PRINCIPAL", "SUPER_ADMIN"),
    deleteCircular,
);

export default router;
