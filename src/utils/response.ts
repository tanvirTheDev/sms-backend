/** @format */

import type { Response } from "express";
import type { ZodError } from "zod";
import { AppError } from "./AppError";
import { Prisma } from "../generated/prisma/client";
// import { Prisma } from "../../generated/prisma"; // adjust path to your generated client

// ── Success ───────────────────────────────────────────────────

export function successResponse(
    res: Response,
    data: unknown,
    message = "SUCCESS",
    statusCode = 200,
) {
    res.status(statusCode).json({ success: true, message, data });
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

// ── Handle Error ──────────────────────────────────────────────

export function handleError(res: Response, err: unknown) {
    // 1. Our own typed errors — most common path
    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            success: false,
            message: err.message,
        });
        return;
    }

    // 2. Prisma known errors (FK violation, unique constraint, not found, etc.)
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
        const { code, meta } = err;

        // P2002 — unique constraint violation
        if (code === "P2002") {
            const fields = (meta?.target as string[])?.join(", ") ?? "field";
            res.status(409).json({
                success: false,
                message: "DUPLICATE_ENTRY",
                detail: `Unique constraint failed on: ${fields}`,
            });
            return;
        }

        // P2003 — foreign key constraint violation
        if (code === "P2003") {
            const field = (meta?.field_name as string) ?? "relation";
            res.status(400).json({
                success: false,
                message: "INVALID_REFERENCE",
                detail: `Referenced record does not exist: ${field}`,
            });
            return;
        }

        // P2025 — record not found (update/delete on non-existent row)
        if (code === "P2025") {
            res.status(404).json({
                success: false,
                message: "RECORD_NOT_FOUND",
            });
            return;
        }

        // Any other Prisma known error
        console.error("[Prisma error]", code, meta);
        res.status(500).json({
            success: false,
            message: "DATABASE_ERROR",
            detail: code,
        });
        return;
    }

    // 3. Prisma validation errors (bad query shape, type mismatch)
    if (err instanceof Prisma.PrismaClientValidationError) {
        console.error("[Prisma validation]", err.message);
        res.status(400).json({
            success: false,
            message: "DATABASE_VALIDATION_ERROR",
        });
        return;
    }

    // 4. Truly unexpected — log fully, return nothing sensitive
    console.error("[Unhandled error]", err);
    res.status(500).json({
        success: false,
        message: "INTERNAL_SERVER_ERROR",
    });
}
