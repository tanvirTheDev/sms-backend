/** @format */

import { Router } from "express";

import authRouter from "../modules/auth/routes";
import schoolRouter from "../modules/school/routes";
import academicRouter from "../modules/academic-year/route";
import { subjectRouter, classSubjectRouter } from "../modules/subject/routes";

const router = Router();

// ═══════════════════════════════════════
// Auth Routes
// ═══════════════════════════════════════
router.use("/auth", authRouter);

// ═══════════════════════════════════════
// School Routes (includes campuses, wings, etc.)
// ═══════════════════════════════════════
router.use("/schools", schoolRouter);

// ═══════════════════════════════════════
// Academic + Calendar (nested under school internally)
// Base: /schools/:schoolId/academic-...
// ═══════════════════════════════════════
router.use("/schools/:schoolId/academic-years", academicRouter);
router.use("/schools/:schoolId/subjects", subjectRouter);
router.use("/schools/:schoolId/classes", classSubjectRouter);

export default router;
