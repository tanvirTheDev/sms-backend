/** @format */

import { Request, Response } from "express";
import { wingService } from "./services";
import { createWingSchema, updateWingSchema } from "./schema";
import { schoolIdParamSchema } from "../school/schema";

// ─── Helpers ───────────────────────────────────────────────────

function handleError(res: Response, err: any) {
    const CONFLICT_ERRORS = new Set([
        "SLUG_CONFLICT",
        "EIIN_CONFLICT",
        "BANBIS_CODE_CONFLICT",
        "CAMPUS_NAME_CONFLICT",
        "WING_CONFLICT",
    ]);
    const NOT_FOUND_ERRORS = new Set([
        "SCHOOL_NOT_FOUND",
        "CAMPUS_NOT_FOUND",
        "WING_NOT_FOUND",
    ]);

    if (CONFLICT_ERRORS.has(err.message)) {
        res.status(409).json({ success: false, message: err.message });
        return;
    }
    if (NOT_FOUND_ERRORS.has(err.message)) {
        res.status(404).json({ success: false, message: err.message });
        return;
    }
    if (err.message === "CAMPUS_HAS_WINGS") {
        res.status(400).json({
            success: false,
            message: "Cannot delete campus with active wings",
        });
        return;
    }

    console.error(err);
    res.status(500).json({ success: false, message: "Internal server error" });
}

function validationError(res: Response, error: any) {
    res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.flatten(),
    });
}

// ══════════════════════════════════════════════════════════════
// WING
// ══════════════════════════════════════════════════════════════

export async function listWings(req: Request, res: Response) {
    try {
        const parsed = schoolIdParamSchema.safeParse({ params: req.params });

        if (!parsed.success) return validationError(res, parsed.error);

        const data = await wingService.list(parsed.data.params.schoolId);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createWing(req: Request, res: Response) {
    try {
        const parsed = createWingSchema.safeParse({
            params: req.params,
            body: req.body,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await wingService.create(params.schoolId, body);
        res.status(201).json({
            success: true,
            message: "Wing activated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateWing(req: Request, res: Response) {
    try {
        const parsed = updateWingSchema.safeParse({
            params: req.params,
            body: req.body,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await wingService.update(params.schoolId, params.id, body);
        res.status(200).json({ success: true, message: "Wing updated", data });
    } catch (err) {
        handleError(res, err);
    }
}
