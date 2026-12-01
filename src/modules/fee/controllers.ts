/** @format */

import { Request, Response } from "express";
import {
    feeStructureService,
    feeCollectionService,
    getMyFeesService,
} from "./services";
import {
    listFeeStructuresSchema,
    getFeeStructureSchema,
    createFeeStructureSchema,
    updateFeeStructureSchema,
    deleteFeeStructureSchema,
    listFeeCollectionsSchema,
    getFeeCollectionSchema,
    createFeeCollectionSchema,
    updateFeeCollectionSchema,
    dueReportSchema,
    feeSummarySchema,
    getMyFeesSchema,
} from "./schema";

// ─── Error Handler ──────────────────────────────────────────────

function handleError(res: Response, err: any) {
    const CONFLICT_ERRORS = new Set(["FEE_STRUCTURE_CONFLICT"]);
    const NOT_FOUND_ERRORS = new Set([
        "FEE_STRUCTURE_NOT_FOUND",
        "FEE_COLLECTION_NOT_FOUND",
        "STUDENT_NOT_FOUND",
        "CLASS_NOT_FOUND",
        "ACADEMIC_YEAR_NOT_FOUND",
    ]);
    const BAD_REQUEST_ERRORS = new Set([
        "FEE_STRUCTURE_HAS_COLLECTIONS",
        "FEE_COLLECTION_WAIVED",
        "DISCOUNT_EXCEEDS_AMOUNT",
        "PAID_AMOUNT_EXCEEDS_DUE",
    ]);

    if (CONFLICT_ERRORS.has(err.message)) {
        res.status(409).json({ success: false, message: err.message });
        return;
    }
    if (NOT_FOUND_ERRORS.has(err.message)) {
        res.status(404).json({ success: false, message: err.message });
        return;
    }
    if (BAD_REQUEST_ERRORS.has(err.message)) {
        res.status(400).json({ success: false, message: err.message });
        return;
    }

    console.error(err);
    res.status(500).json({ success: false, message: "Internal server error" });
}

// ─── Validation Helper ──────────────────────────────────────────

function validationError(res: Response, error: any) {
    res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.flatten(),
    });
}

// ══════════════════════════════════════════════════════════════
// FEE STRUCTURE CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listFeeStructures(req: Request, res: Response) {
    try {
        const parsed = listFeeStructuresSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await feeStructureService.list(
            params.schoolId,
            query ?? {},
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getFeeStructure(req: Request, res: Response) {
    try {
        const parsed = getFeeStructureSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await feeStructureService.getById(
            params.schoolId,
            params.id,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createFeeStructure(req: Request, res: Response) {
    try {
        const parsed = createFeeStructureSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await feeStructureService.create(params.schoolId, body);
        res.status(201).json({
            success: true,
            message: "Fee structure created",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateFeeStructure(req: Request, res: Response) {
    try {
        const parsed = updateFeeStructureSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await feeStructureService.update(
            params.schoolId,
            params.id,
            body,
        );
        res.status(200).json({
            success: true,
            message: "Fee structure updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deleteFeeStructure(req: Request, res: Response) {
    try {
        const parsed = deleteFeeStructureSchema.safeParse({
            params: req.params,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await feeStructureService.delete(params.schoolId, params.id);
        res.status(200).json({
            success: true,
            message: "Fee structure deleted",
        });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// FEE COLLECTION CONTROLLERS
// ══════════════════════════════════════════════════════════════

export const getMyFees = async (req: Request, res: Response) => {
    try {
        const parsed = getMyFeesSchema.safeParse({
            params: req.params,
            query: req.query,
            body: req.body,
        });

        if (!parsed.success) {
            res.status(400).json({
                success: false,
                message: "Validation failed",
                errors: parsed.error.flatten().fieldErrors,
            });
            return;
        }

        const user = (req as any).user;
        const data = await getMyFeesService(parsed.data, user.id, user.role);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
};

export async function listFeeCollections(req: Request, res: Response) {
    try {
        const parsed = listFeeCollectionsSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const result = await feeCollectionService.list(
            params.schoolId,
            query ?? {},
        );
        res.status(200).json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getFeeCollection(req: Request, res: Response) {
    try {
        const parsed = getFeeCollectionSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await feeCollectionService.getById(
            params.schoolId,
            params.id,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createFeeCollection(req: Request, res: Response) {
    try {
        const parsed = createFeeCollectionSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const collectedBy = (req as any).user?.id ?? "system";
        const data = await feeCollectionService.create(
            params.schoolId,
            collectedBy,
            body,
        );
        res.status(201).json({
            success: true,
            message: "Fee collected",
            data: {
                id: data.collection.id,
                receiptNo: data.collection.receiptNo,
                status: data.collection.status,
                paidAmount: data.collection.paidAmount,
                lateFeeCollection: data.lateFeeCollection,
                lateFeeCharged: data.lateFeeCharged,
            },
        });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateFeeCollection(req: Request, res: Response) {
    try {
        const parsed = updateFeeCollectionSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const user = (req as any).user;
        const data = await feeCollectionService.update(
            params.schoolId,
            params.id,
            user?.id ?? "system",
            String(user?.role ?? ""),
            body,
        );
        res.status(200).json({
            success: true,
            message: "Fee collection updated",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// REPORTS
// ══════════════════════════════════════════════════════════════

export async function getDueReport(req: Request, res: Response) {
    try {
        const parsed = dueReportSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await feeCollectionService.dueReport(
            params.schoolId,
            query ?? {},
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getFeeSummary(req: Request, res: Response) {
    try {
        const parsed = feeSummarySchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await feeCollectionService.summary(
            params.schoolId,
            query ?? {},
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}
