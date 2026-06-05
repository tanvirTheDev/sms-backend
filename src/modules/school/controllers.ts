/** @format */

import { Request, Response } from "express";
import { schoolService, campusService, wingService } from "./services";

// ─── Helpers ───────────────────────────────────────────────────

function handleError(res: Response, err: any) {
    const conflictErrors = [
        "SLUG_CONFLICT",
        "EIIN_CONFLICT",
        "BANBIS_CODE_CONFLICT",
        "CAMPUS_NAME_CONFLICT",
        "WING_CONFLICT",
    ];
    const notFoundErrors = [
        "SCHOOL_NOT_FOUND",
        "CAMPUS_NOT_FOUND",
        "WING_NOT_FOUND",
    ];

    if (conflictErrors.includes(err.message)) {
        res.status(409).json({ success: false, message: err.message });
        return;
    }
    if (notFoundErrors.includes(err.message)) {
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

// ══════════════════════════════════════════════════════════════
// SCHOOL
// ══════════════════════════════════════════════════════════════

export async function listSchools(req: Request, res: Response) {
    try {
        const query = {
            page: req.query.page ? Number(req.query.page) : 1,
            limit: req.query.limit ? Number(req.query.limit) : 20,
            search: req.query.search as string | undefined,
            isActive:
                req.query.isActive !== undefined
                    ? req.query.isActive === "true"
                    : undefined,
        };

        const result = await schoolService.list(query);
        res.status(200).json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getSchool(req: Request, res: Response) {
    try {
        const data = await schoolService.getById(req.params.id);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createSchool(req: Request, res: Response) {
    try {
        const data = await schoolService.create(req.body);
        res.status(201).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateSchool(req: Request, res: Response) {
    try {
        const data = await schoolService.update(req.params.id, req.body);
        res.status(200).json({
            success: true,
            message: "School updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deactivateSchool(req: Request, res: Response) {
    try {
        await schoolService.deactivate(req.params.id);
        res.status(200).json({ success: true, message: "School deactivated" });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getSchoolDashboard(req: Request, res: Response) {
    try {
        const data = await schoolService.getDashboard(req.params.schoolId);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// CAMPUS
// ══════════════════════════════════════════════════════════════

export async function listCampuses(req: Request, res: Response) {
    try {
        const data = await campusService.list(req.params.schoolId);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createCampus(req: Request, res: Response) {
    try {
        const data = await campusService.create(req.params.schoolId, req.body);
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
        const data = await campusService.update(
            req.params.schoolId,
            req.params.id,
            req.body,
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
        await campusService.delete(req.params.schoolId, req.params.id);
        res.status(200).json({ success: true, message: "Campus deleted" });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// WING
// ══════════════════════════════════════════════════════════════

export async function listWings(req: Request, res: Response) {
    try {
        const data = await wingService.list(req.params.schoolId);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createWing(req: Request, res: Response) {
    try {
        const data = await wingService.create(req.params.schoolId, req.body);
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
        const data = await wingService.update(
            req.params.schoolId,
            req.params.id,
            req.body,
        );
        res.status(200).json({ success: true, message: "Wing updated", data });
    } catch (err) {
        handleError(res, err);
    }
}
