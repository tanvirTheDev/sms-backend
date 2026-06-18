/** @format */

import type { Response } from "express";
import type { ZodError } from "zod";
import { AppError } from "./AppError";

// ── Success ───────────────────────────────────────────────────

export function successResponse(
    res: Response,
    data: unknown,
    message = "SUCCESS",
    statusCode = 200,
) {
    res.status(statusCode).json({
        success: true,
        message,
        data,
    });
}

export function createdResponse(
    res: Response,
    data: unknown,
    message = "CREATED",
) {
    return successResponse(res, data, message, 201);
}

// ── Validation Error (Zod) ────────────────────────────────────

export function validationError(res: Response, error: ZodError) {
    res.status(400).json({
        success: false,
        message: "VALIDATION_ERROR",
        errors: error.issues.map((e) => ({
            field: e.path.join("."),
            message: e.message,
        })),
    });
}

// ── Handle Error (AppError or unknown) ───────────────────────
// All service-layer throws use AppError with an uppercase code string.
// Anything else is an unexpected 500.

export function handleError(res: Response, err: unknown) {
    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            success: false,
            message: err.message, // e.g. "FEE_STRUCTURE_NOT_FOUND"
        });
        return;
    }

    // Unexpected error — log it, never leak internals to the client
    console.error("[Unhandled error]", err);
    res.status(500).json({
        success: false,
        message: "INTERNAL_SERVER_ERROR",
    });
}
