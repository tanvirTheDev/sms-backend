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

const router = Router({ mergeParams: true }); // mergeParams for nested :schoolId

const { SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, TEACHER, OFFICE_STAFF } =
    UserRole;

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
