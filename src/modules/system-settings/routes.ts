/** @format */

import { Router } from "express";

import * as controller from "./controller";
import { authenticate, authorize } from "../../middlewares";

const router = Router();

// All system settings endpoints are SUPER_ADMIN only
router.use(authenticate, authorize("SUPER_ADMIN"));

// ── GET    /system/settings
router.get("/", controller.getSettings);

// ── PATCH  /system/settings
router.patch("/", controller.updateSettings);

// ── PATCH  /system/settings/maintenance
// Separate endpoint so a dedicated "kill switch" button in the
// super-admin UI can hit a clean, unambiguous endpoint
router.patch("/maintenance", controller.toggleMaintenance);

export default router;
