/** @format */

import { Router } from "express";
import { authenticate, authorize, authorizeSchool } from "../../middlewares";
import { UserRole } from "../../generated/prisma/enums";
import {
    createCampus,
    deleteCampus,
    listCampuses,
    updateCampus,
} from "./controllers";

const router = Router({ mergeParams: true });

const { SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL } = UserRole;

router.use((req, res, next) => {
    console.log("params:", req.params);
    next();
});

router.get("/", authenticate, authorizeSchool, listCampuses);

router.post(
    "/",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    createCampus,
);

router.patch(
    "/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL),
    updateCampus,
);

router.delete(
    "/:id",
    authenticate,
    authorizeSchool,
    authorize(SUPER_ADMIN, SCHOOL_ADMIN),
    deleteCampus,
);

export default router;
