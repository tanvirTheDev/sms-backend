/** @format */

import { Request, Response } from "express";
import { libraryBookService, libraryIssueService } from "./services";
import {
    listLibraryBooksSchema,
    getLibraryBookSchema,
    createLibraryBookSchema,
    updateLibraryBookSchema,
    deleteLibraryBookSchema,
    listLibraryIssuesSchema,
    createLibraryIssueSchema,
    returnLibraryIssueSchema,
} from "./schema";

// ─── Error Handler ──────────────────────────────────────────────

function handleError(res: Response, err: any) {
    const CONFLICT_ERRORS = new Set(["ISBN_CONFLICT", "ISSUE_ALREADY_ACTIVE"]);
    const NOT_FOUND_ERRORS = new Set([
        "BOOK_NOT_FOUND",
        "STUDENT_NOT_FOUND",
        "ISSUE_NOT_FOUND",
    ]);
    const BAD_REQUEST_ERRORS = new Set([
        "AVAILABLE_EXCEEDS_TOTAL",
        "BOOK_HAS_ACTIVE_ISSUES",
        "BOOK_NOT_AVAILABLE",
        "INVALID_DUE_DATE",
        "ISSUE_ALREADY_RETURNED",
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
// LIBRARY BOOK CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listLibraryBooks(req: Request, res: Response) {
    try {
        const parsed = listLibraryBooksSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const result = await libraryBookService.list(
            params.schoolId,
            query ?? {},
        );
        res.status(200).json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getLibraryBook(req: Request, res: Response) {
    try {
        const parsed = getLibraryBookSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await libraryBookService.getById(
            params.schoolId,
            params.id,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createLibraryBook(req: Request, res: Response) {
    try {
        const parsed = createLibraryBookSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await libraryBookService.create(params.schoolId, body);
        res.status(201).json({ success: true, message: "Book added", data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function updateLibraryBook(req: Request, res: Response) {
    try {
        const parsed = updateLibraryBookSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await libraryBookService.update(
            params.schoolId,
            params.id,
            body,
        );
        res.status(200).json({ success: true, message: "Book updated", data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function deleteLibraryBook(req: Request, res: Response) {
    try {
        const parsed = deleteLibraryBookSchema.safeParse({
            params: req.params,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        await libraryBookService.delete(params.schoolId, params.id);
        res.status(200).json({ success: true, message: "Book removed" });
    } catch (err) {
        handleError(res, err);
    }
}

// ══════════════════════════════════════════════════════════════
// LIBRARY ISSUE CONTROLLERS
// ══════════════════════════════════════════════════════════════

export async function listLibraryIssues(req: Request, res: Response) {
    try {
        const parsed = listLibraryIssuesSchema.safeParse({
            params: req.params,
            query: req.query,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, query } = parsed.data;
        const result = await libraryIssueService.list(
            params.schoolId,
            query ?? {},
        );
        res.status(200).json({ success: true, ...result });
    } catch (err) {
        handleError(res, err);
    }
}

export async function getLibraryIssue(req: Request, res: Response) {
    try {
        const parsed = getLibraryBookSchema.safeParse({ params: req.params });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params } = parsed.data;
        const data = await libraryIssueService.getById(
            params.schoolId,
            params.id,
        );
        res.status(200).json({ success: true, data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function createLibraryIssue(req: Request, res: Response) {
    try {
        const parsed = createLibraryIssueSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await libraryIssueService.create(params.schoolId, body);
        res.status(201).json({ success: true, message: "Book issued", data });
    } catch (err) {
        handleError(res, err);
    }
}

export async function returnLibraryIssue(req: Request, res: Response) {
    try {
        const parsed = returnLibraryIssueSchema.safeParse({
            params: req.params,
            body: req.body,
        });
        if (!parsed.success) return validationError(res, parsed.error);

        const { params, body } = parsed.data;
        const data = await libraryIssueService.returnBook(
            params.schoolId,
            params.id,
            body,
        );
        res.status(200).json({ success: true, message: "Book returned", data });
    } catch (err) {
        handleError(res, err);
    }
}
