/** @format */

import { Router } from "express";
import { listWings, createWing, updateWing } from "./controllers";
import { authenticate, authorize, authorizeSchool } from "../../middlewares";
import { UserRole } from "../../generated/prisma/enums";

const router = Router({ mergeParams: true });

const { SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL } = UserRole;

router.get("/", authenticate, authorizeSchool, listWings);

router.post(
    "/",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    createWing,
);

router.patch(
    "/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    updateWing,
);

export default router;
