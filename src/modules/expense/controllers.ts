/** @format */

import { Request, Response } from "express";
import { expenseService } from "./services";
import {
    listExpensesSchema,
    getExpenseSchema,
    createExpenseSchema,
    updateExpenseSchema,
    deleteExpenseSchema,
    expenseSummarySchema,
} from "./schema";

// ─── Error Handler ──────────────────────────────────────────────

function handleError(res: Response, err: any) {
    const NOT_FOUND_ERRORS = new Set([
        "EXPENSE_NOT_FOUND",
        "SCHOOL_NOT_FOUND",
    ]);

    if (NOT_FOUND_ERRORS.has(err.message)) {
        res.status(404).json({ success: false, message: err.message });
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
// CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listExpenses(req: Request, res: Response) {
    try {
        const parsed = listExpensesSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const result = await expenseService.list(params.schoolId, query ?? {});
        res.status(200).json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getExpense(req: Request, res: Response) {
    try {
        const parsed = getExpenseSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await expenseService.getById(params.schoolId, params.id);
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createExpense(req: Request, res: Response) {
    try {
        const parsed = createExpenseSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const createdBy = (req as any).user?.id ?? "system";
        const data = await expenseService.create(params.schoolId, createdBy, body);
        res.status(201).json({ success: true, message: "Expense recorded", data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateExpense(req: Request, res: Response) {
    try {
        const parsed = updateExpenseSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await expenseService.update(params.schoolId, params.id, body);
        res.status(200).json({ success: true, message: "Expense updated", data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deleteExpense(req: Request, res: Response) {
    try {
        const parsed = deleteExpenseSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await expenseService.delete(params.schoolId, params.id);
        res.status(200).json({ success: true, message: "Expense deleted" });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getExpenseSummary(req: Request, res: Response) {
    try {
        const parsed = expenseSummarySchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const data = await expenseService.summary(params.schoolId, query ?? {});
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}