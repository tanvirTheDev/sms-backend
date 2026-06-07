/** @format */

import { Router } from "express";
import {
    listSubjects,
    getSubject,
    createSubject,
    updateSubject,
    deleteSubject,
    listClassSubjects,
    assignSubject,
    removeSubject,
} from "./controllers";
import { authenticate, authorize, authorizeSchool } from "../../middlewares";
import { UserRole } from "../../generated/prisma/enums";

const { SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, TEACHER, OFFICE_STAFF } =
    UserRole;

// ─── Subject Router  →  mounted at /schools/:schoolId/subjects ─
export const subjectRouter = Router({ mergeParams: true });

subjectRouter.get("/", authenticate, authorizeSchool, listSubjects);

subjectRouter.post(
    "/",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, OFFICE_STAFF),
    createSubject,
);

subjectRouter.get("/:id", authenticate, authorizeSchool, getSubject);

subjectRouter.patch(
    "/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, OFFICE_STAFF),
    updateSubject,
);

subjectRouter.delete(
    "/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, OFFICE_STAFF),
    deleteSubject,
);

// ─── Class Subject Router  →  mounted at /schools/:schoolId/classes ─
export const classSubjectRouter = Router({ mergeParams: true });

classSubjectRouter.get(
    "/:classId/subjects",
    authenticate,
    authorizeSchool,
    listClassSubjects,
);

classSubjectRouter.post(
    "/:classId/subjects",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, OFFICE_STAFF),
    assignSubject,
);

classSubjectRouter.delete(
    "/:classId/subjects/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, OFFICE_STAFF),
    removeSubject,
);
