/** @format */

import { Router } from "express";
import {
    listLibraryBooks,
    getLibraryBook,
    createLibraryBook,
    updateLibraryBook,
    deleteLibraryBook,
    listLibraryIssues,
    getLibraryIssue,
    createLibraryIssue,
    returnLibraryIssue,
} from "./controllers";
import { authenticate, authorize } from "../../middlewares";


// ══════════════════════════════════════════════════════════════
// LIBRARY BOOK ROUTER
// Mounted at: /api/v1/schools/:schoolId/library/books
// ══════════════════════════════════════════════════════════════

export const libraryBookRouter = Router({ mergeParams: true });

libraryBookRouter
    .route("/")
    .get(
        authenticate,
        authorize(
            "SUPER_ADMIN",
            "SCHOOL_ADMIN",
            "PRINCIPAL",
            "LIBRARIAN",
            "TEACHER",
        ),
        listLibraryBooks,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "LIBRARIAN"),
        createLibraryBook,
    );

libraryBookRouter
    .route("/:id")
    .get(
        authenticate,
        authorize(
            "SUPER_ADMIN",
            "SCHOOL_ADMIN",
            "PRINCIPAL",
            "LIBRARIAN",
            "TEACHER",
        ),
        getLibraryBook,
    )
    .patch(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "LIBRARIAN"),
        updateLibraryBook,
    )
    .delete(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "LIBRARIAN"),
        deleteLibraryBook,
    );

// ══════════════════════════════════════════════════════════════
// LIBRARY ISSUE ROUTER
// Mounted at: /api/v1/schools/:schoolId/library/issues
// ══════════════════════════════════════════════════════════════

export const libraryIssueRouter = Router({ mergeParams: true });

libraryIssueRouter
    .route("/")
    .get(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "LIBRARIAN"),
        listLibraryIssues,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "LIBRARIAN"),
        createLibraryIssue,
    );

libraryIssueRouter.get(
    "/:id",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "LIBRARIAN"),
    getLibraryIssue,
);

libraryIssueRouter.patch(
    "/:id/return",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "LIBRARIAN"),
    returnLibraryIssue,
);
