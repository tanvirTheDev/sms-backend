/** @format */

import { Router } from "express";
import {
    listClasses,
    getClass,
    createClass,
    updateClass,
    deleteClass,
    listSections,
    createSection,
    updateSection,
    deleteSection,
} from "./controllers";
import { authenticate, authorize, authorizeSchool } from "../../middlewares";
import { UserRole } from "../../generated/prisma/enums";

const router = Router({ mergeParams: true }); // mergeParams for nested :schoolId

const { SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, TEACHER, OFFICE_STAFF } =
    UserRole;

// ══════════════════════════════════════════════════════════════
// CLASS  →  /schools/:schoolId/classes
// ══════════════════════════════════════════════════════════════

router.get("/", authenticate, authorizeSchool, listClasses);

router.post(
    "/",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, OFFICE_STAFF),
    createClass,
);

router.get("/:id", authenticate, authorizeSchool, getClass);

router.patch(
    "/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, OFFICE_STAFF),
    updateClass,
);

router.delete(
    "/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    deleteClass,
);

// ══════════════════════════════════════════════════════════════
// SECTION  →  /schools/:schoolId/classes/:classId/sections
// ══════════════════════════════════════════════════════════════

router.get("/:classId/sections", authenticate, authorizeSchool, listSections);

router.post(
    "/:classId/sections",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, OFFICE_STAFF),
    createSection,
);

router.patch(
    "/:classId/sections/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, OFFICE_STAFF),
    updateSection,
);

router.delete(
    "/:classId/sections/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    deleteSection,
);

export default router;
