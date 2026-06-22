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
import dynamicUpload from "../../middlewares/multer";

const router = Router({ mergeParams: true });

router.use(authenticate);

// ── GET    /schools/:schoolId/circulars
router.get("/", listCirculars);

// ── POST   /schools/:schoolId/circulars
// upload.single("file") — field name must be "file" in the multipart form
router.post(
    "/",
    authorize("SCHOOL_ADMIN", "PRINCIPAL", "SUPER_ADMIN"),
    dynamicUpload({ method: "single", fieldName: "file" }),
    createCircular,
);

// ── GET    /schools/:schoolId/circulars/:id
router.get("/:id", getCircular);

// ── PATCH  /schools/:schoolId/circulars/:id
router.patch(
    "/:id",
    authorize("SCHOOL_ADMIN", "PRINCIPAL", "SUPER_ADMIN"),
    dynamicUpload({ method: "single", fieldName: "file" }),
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
