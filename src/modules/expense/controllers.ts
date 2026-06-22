/** @format */

import { Request, Response } from "express";
import * as expenseService from "./services";
import {
    listExpensesSchema,
    getExpenseSchema,
    createExpenseSchema,
    updateExpenseSchema,
    deleteExpenseSchema,
    expenseSummarySchema,
} from "./schema";
import { handleError, validationError } from "../../utils/response";
import uploadToCloudinary from "../../utils/uploadToCloudinary";

// ─── Error map ────────────────────────────────────────────────

const ERROR_MAP: Record<string, { status: number; message: string }> = {
    EXPENSE_NOT_FOUND: { status: 404, message: "Expense not found" },
    SCHOOL_NOT_FOUND: { status: 404, message: "School not found" },
    INVALID_FILE_TYPE: {
        status: 400,
        message: "Invalid file type. Allowed: PDF, JPG, JPEG, PNG",
    },
    FILE_TOO_LARGE: { status: 400, message: "Attachment must not exceed 5 MB" },
};

// ─── Allowed attachment types ─────────────────────────────────

const ALLOWED_MIME_TYPES = new Set([
    "application/pdf",
    "image/jpeg",
    "image/jpg",
    "image/png",
]);
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

// ─── Upload helper ────────────────────────────────────────────

async function uploadAttachment(
    file: Express.Multer.File,
    schoolId: string,
): Promise<string> {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) throw "INVALID_FILE_TYPE";
    if (file.size > MAX_BYTES) throw "FILE_TOO_LARGE";

    const { url } = await uploadToCloudinary(
        file.buffer,
        file.originalname,
        `edumanage/schools/${schoolId}/expenses`,
    );

    return url;
}

// ══════════════════════════════════════════════════════════════
// CONTROLLERS
// ══════════════════════════════════════════════════════════════

// ─── GET /schools/:schoolId/expenses ─────────────────────────

export async function listExpenses(req: Request, res: Response): Promise<void> {
    const parsed = listExpensesSchema.safeParse({
        params: req.params,
        query: req.query,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const result = await expenseService.list(
            parsed.data.params.schoolId,
            parsed.data.query,
        );
        res.json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── GET /schools/:schoolId/expenses/summary ─────────────────

export async function getExpenseSummary(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = expenseSummarySchema.safeParse({
        params: req.params,
        query: req.query,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await expenseService.summary(
            parsed.data.params.schoolId,
            parsed.data.query,
        );
        res.json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── GET /schools/:schoolId/expenses/:id ─────────────────────

export async function getExpense(req: Request, res: Response): Promise<void> {
    const parsed = getExpenseSchema.safeParse({ params: req.params });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        const data = await expenseService.getById(
            parsed.data.params.schoolId,
            parsed.data.params.id,
        );
        res.json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── POST /schools/:schoolId/expenses ────────────────────────
// Accepts multipart/form-data so the receipt image / PDF can be
// attached in the same request as the expense fields.

export async function createExpense(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = createExpenseSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    const { params, body } = parsed.data;
    const createdBy = (req as any).user?.id as string;

    try {
        // Upload receipt/attachment if provided
        let attachment: string | undefined;
        if (req.file) {
            attachment = await uploadAttachment(req.file, params.schoolId);
        }

        const data = await expenseService.create(params.schoolId, createdBy, {
            ...body,
            attachment,
        });

        res.status(201).json({
            success: true,
            message: "Expense recorded",
            data,
        });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── PATCH /schools/:schoolId/expenses/:id ───────────────────

export async function updateExpense(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = updateExpenseSchema.safeParse({
        params: req.params,
        body: req.body,
    });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    const { params, body } = parsed.data;

    try {
        // Replace attachment only if a new file is uploaded
        let attachment: string | undefined;
        if (req.file) {
            attachment = await uploadAttachment(req.file, params.schoolId);
        }

        const data = await expenseService.update(params.schoolId, params.id, {
            ...body,
            ...(attachment !== undefined && { attachment }),
        });

        res.json({ success: true, message: "Expense updated", data });
    } catch (err) {
        handleError(res, err);
    }
}

// ─── DELETE /schools/:schoolId/expenses/:id ──────────────────

export async function deleteExpense(
    req: Request,
    res: Response,
): Promise<void> {
    const parsed = deleteExpenseSchema.safeParse({ params: req.params });
    if (!parsed.success) {
        validationError(res, parsed.error);
        return;
    }

    try {
        await expenseService.remove(
            parsed.data.params.schoolId,
            parsed.data.params.id,
        );
        res.json({ success: true, message: "Expense deleted" });
    } catch (err) {
        handleError(res, err);
    }
}
