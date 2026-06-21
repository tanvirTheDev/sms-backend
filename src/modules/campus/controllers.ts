/** @format */
/** @format */

import { Request, Response } from "express";
import { campusService } from "./services";
import {
    createCampusSchema,
    updateCampusSchema,
    deleteCampusSchema,
} from "./schema";
import { schoolIdParamSchema } from "../school/schema";
import { Prisma } from "../../generated/prisma/client";

// ─── Helpers ───────────────────────────────────────────────────

// import { Prisma } from "@prisma/client";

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

    // ── Safety net: raw Prisma errors that slipped past service checks ──
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
        // P2003 — Foreign key constraint violation
        if (err.code === "P2003") {
            res.status(404).json({
                success: false,
                message: "Referenced resource not found",
            });
            return;
        }
        // P2002 — Unique constraint violation
        if (err.code === "P2002") {
            res.status(409).json({
                success: false,
                message: "A record with this value already exists",
            });
            return;
        }
        // P2025 — Record to update/delete does not exist
        if (err.code === "P2025") {
            res.status(404).json({
                success: false,
                message: "Resource not found",
            });
            return;
        }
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
// CAMPUS
// ══════════════════════════════════════════════════════════════

export async function listCampuses(req: Request, res: Response) {
    try {
        console.log("req.params :", req.params);
        const parsed = schoolIdParamSchema.safeParse({ params: req.params });

        if (!parsed.success) return validationError(res, parsed.error);

        const data = await campusService.list(parsed.data.params.schoolId);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createCampus(req: Request, res: Response) {
    try {
        const parsed = createCampusSchema.safeParse({
            params: req.params,
            body: req.body,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await campusService.create(params.schoolId, body);
        res.status(201).json({
            success: true,
            message: "Campus created",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateCampus(req: Request, res: Response) {
    try {
        const parsed = updateCampusSchema.safeParse({
            params: req.params,
            body: req.body,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await campusService.update(
            params.schoolId,
            params.id,
            body,
        );
        res.status(200).json({
            success: true,
            message: "Campus updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deleteCampus(req: Request, res: Response) {
    try {
        const parsed = deleteCampusSchema.safeParse({ params: req.params });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await campusService.delete(params.schoolId, params.id);
        res.status(200).json({ success: true, message: "Campus deleted" });
    } catch (err) {
        handleError(res, err);
    }
}
