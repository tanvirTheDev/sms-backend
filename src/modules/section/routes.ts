/** @format */

import { Router } from "express";
import {
    listSections,
    createSection,
    updateSection,
    deleteSection,
} from "./controllers";
import { authenticate, authorize, authorizeSchool } from "../../middlewares";
import { UserRole } from "../../generated/prisma/enums";

const router = Router({ mergeParams: true });

const { SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, TEACHER, OFFICE_STAFF } =
    UserRole;

// ══════════════════════════════════════════════════════════════
// SECTION  →  /schools/:schoolId/classes/:classId/sections
// ══════════════════════════════════════════════════════════════

router.get("/", authenticate, authorizeSchool, listSections);

router.post(
    "/",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, OFFICE_STAFF),
    createSection,
);

router.patch(
    "/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, OFFICE_STAFF),
    updateSection,
);

router.delete(
    "/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    deleteSection,
);

export default router;
