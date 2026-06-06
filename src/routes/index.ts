/** @format */

import { Router } from "express";

import authRouter from "../modules/auth/routes";
import schoolRouter from "../modules/school/routes";
import academicRouter from "../modules/academic-year/route";
import { subjectRouter, classSubjectRouter } from "../modules/subject/routes";
import { attendanceRouter, promotionRouter } from "../modules/students/routes";
import studentRouter from "../modules/students/routes";
import routineRouter from "../modules/routine/routes";
import guardianRouter from "../modules/guardian/routes";

import {
    staffRouter,
    staffAttendanceRouter,
    salaryRouter,
} from "../modules/staff/routes";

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

router.use("/schools/:schoolId/students", studentRouter);
router.use("/schools/:schoolId/student-attendance", attendanceRouter);
router.use("/schools/:schoolId/promotions", promotionRouter);

router.use("/schools/:schoolId/staff", staffRouter);
router.use("/schools/:schoolId/staff-attendance", staffAttendanceRouter);
router.use("/schools/:schoolId/salary", salaryRouter);

router.use("/schools/:schoolId/classes/:classId/routine", routineRouter);
router.use("/schools/:schoolId/students/:studentId/guardians", guardianRouter);

export default router;
