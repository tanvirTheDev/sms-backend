/** @format */

import type { Request, Response } from "express";
import {
    getSchoolSettingsSchema,
    updateSchoolSettingsSchema,
    getCountersSchema,
    resetCounterSchema,
} from "./schema";
import * as service from "./service";
import { handleError, validationError } from "../../utils/response";
// import { validationError, handleError } from "../../lib/response";

// ─── Error code → HTTP status map ──────────────────────────────

const ERROR_MAP: Record<string, { status: number; message: string }> = {
    SCHOOL_NOT_FOUND: { status: 404, message: "School not found" },
    LATE_FEE_AMOUNT_REQUIRED: {
        status: 400,
        message: "lateFeeAmount is required when lateFeeEnabled is true",
    },
};

// ─── GET /schools/:schoolId/settings ───────────────────────────

export async function getSettings(req: Request, res: Response): Promise<void> {
    const parsed = getSchoolSettingsSchema.safeParse({ params: req.params });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await service.getSchoolSettings(
            parsed.data.params.schoolId,
        );
        res.json({ success: true, data });
    } catch (e) {
        handleError(res, e);
    }
}

// ─── PATCH /schools/:schoolId/settings ─────────────────────────

export async function updateSettings(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = updateSchoolSettingsSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await service.updateSchoolSettings(
            parsed.data.params.schoolId,
            parsed.data.body,
        );
        res.json({ success: true, message: "Settings updated", data });
    } catch (e) {
        handleError(res, e);
    }
}

// ─── GET /schools/:schoolId/settings/counters ──────────────────

export async function getCounters(req: Request, res: Response): Promise<void> {
    const parsed = getCountersSchema.safeParse({ params: req.params });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await service.getSchoolCounters(
            parsed.data.params.schoolId,
        );
        res.json({ success: true, data });
    } catch (e) {
        handleError(res, e);
    }
}

// ─── PATCH /schools/:schoolId/settings/counters/reset ──────────

export async function resetCounter(req: Request, res: Response): Promise<void> {
    const parsed = resetCounterSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await service.resetCounter(
            parsed.data.params.schoolId,
            parsed.data.body,
        );
        res.json({ success: true, message: "Counter reset", data });
    } catch (e) {
        handleError(res, e);
    }
}
