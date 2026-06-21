/** @format */

import type { Request, Response } from "express";
import { updateSystemSettingsSchema, toggleMaintenanceSchema } from "./schema";
import * as service from "./service";
import { handleError, validationError } from "../../utils/response";
// import { validationError, handleError } from '../../lib/response';

// System settings has no domain errors — only Prisma failures
const ERROR_MAP: Record<string, { status: number; message: string }> = {};

// ─── GET /system/settings ──────────────────────────────────────

export async function getSettings(_req: Request, res: Response): Promise<void> {
    try {
        const data = await service.getSystemSettings();
        res.json({ success: true, data });
    } catch (e) {
        handleError(res, e);
    }
}

// ─── PATCH /system/settings ────────────────────────────────────

export async function updateSettings(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = updateSystemSettingsSchema.safeParse({ body: req.body });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await service.updateSystemSettings(parsed.data.body);
        res.json({ success: true, message: "System settings updated", data });
    } catch (e) {
        handleError(res, e);
    }
}

// ─── PATCH /system/settings/maintenance ────────────────────────

export async function toggleMaintenance(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = toggleMaintenanceSchema.safeParse({ body: req.body });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await service.toggleMaintenance(parsed.data.body);
        const mode = data.maintenanceMode ? "enabled" : "disabled";
        res.json({ success: true, message: `Maintenance mode ${mode}`, data });
    } catch (e) {
        handleError(res, e);
    }
}
