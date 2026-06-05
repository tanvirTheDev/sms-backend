/** @format */

import { Request, Response } from "express";
import { schoolService, campusService, wingService } from "./services";
import {
    listSchoolsSchema,
    getSchoolSchema,
    createSchoolSchema,
    updateSchoolSchema,
    schoolIdParamSchema,
    createCampusSchema,
    updateCampusSchema,
    deleteCampusSchema,
    createWingSchema,
    updateWingSchema,
} from "./schema";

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
// SCHOOL
// ══════════════════════════════════════════════════════════════

export async function listSchools(req: Request, res: Response) {
    try {
        const parsed = listSchoolsSchema.safeParse({ query: req.query });

        if (!parsed.success) return validationError(res, parsed.error);

        const result = await schoolService.list(parsed.data.query);
        res.status(200).json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getSchool(req: Request, res: Response) {
    try {
        const parsed = getSchoolSchema.safeParse({ params: req.params });

        if (!parsed.success) return validationError(res, parsed.error);

        const data = await schoolService.getById(parsed.data.params.id);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createSchool(req: Request, res: Response) {
    try {
        const parsed = createSchoolSchema.safeParse({ body: req.body });

        if (!parsed.success) return validationError(res, parsed.error);

        const data = await schoolService.create(parsed.data.body);
        res.status(201).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateSchool(req: Request, res: Response) {
    try {
        const parsed = updateSchoolSchema.safeParse({
            params: req.params,
            body: req.body,
        });

        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await schoolService.update(params.id, body);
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
        const parsed = getSchoolSchema.safeParse({ params: req.params });

        if (!parsed.success) return validationError(res, parsed.error);

        await schoolService.deactivate(parsed.data.params.id);
        res.status(200).json({ success: true, message: "School deactivated" });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getSchoolDashboard(req: Request, res: Response) {
    try {
        const parsed = schoolIdParamSchema.safeParse({ params: req.params });

        if (!parsed.success) return validationError(res, parsed.error);

        const data = await schoolService.getDashboard(
            parsed.data.params.schoolId,
        );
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
