/** @format */

import { Router } from "express";

import authRouter from "../modules/auth/routes";
import schoolRouter from "../modules/school/routes";
import campusRouter from "../modules/campus/routes";
import wingRouter from "../modules/wing/routes";
import academicRouter from "../modules/academic-year/route";
import { subjectRouter, classSubjectRouter } from "../modules/subject/routes";
import studentRouter from "../modules/students/routes";
import routineRouter from "../modules/routine/routes";
import guardianRouter from "../modules/guardian/routes";
import promotionRouter from "../modules/promotion/routes";
import expenseRouter from "../modules/expense/routes";
import noticeRouter from "../modules/notice/routes";
import circularRouter from "../modules/circular/routes";
import studentAttendanceRouter from "../modules/student-attendance/routes";
import { staffLeaveRouter, schoolLeaveRouter } from "../modules/leave/routes";
import { feeStructureRouter, feeCollectionRouter } from "../modules/fee/routes";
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
// School Routes
// ═══════════════════════════════════════
router.use("/schools", schoolRouter);
// campus routes
router.use("/schools/:schoolId/campuses", campusRouter);
// wing routes
router.use("/schools/:schoolId/wings", wingRouter);

// ═══════════════════════════════════════
// Academic + Calendar (nested under school internally)
// Base: /schools/:schoolId/academic-...
// ═══════════════════════════════════════
router.use("/schools/:schoolId/academic-years", academicRouter);
router.use("/schools/:schoolId/subjects", subjectRouter);
router.use("/schools/:schoolId/classes", classSubjectRouter);

router.use("/schools/:schoolId/students", studentRouter);
router.use("/schools/:schoolId/student-attendance", studentAttendanceRouter);
router.use("/schools/:schoolId/promotions", promotionRouter);

router.use("/schools/:schoolId/staff", staffRouter);
router.use("/schools/:schoolId/staff-attendance", staffAttendanceRouter);
router.use("/schools/:schoolId/salary", salaryRouter);

router.use("/schools/:schoolId/classes/:classId/routine", routineRouter);
router.use("/schools/:schoolId/students/:studentId/guardians", guardianRouter);

// Staff's own leave timeline
router.use("/schools/:schoolId/staff/:staffId/leaves", staffLeaveRouter);

// Admin dashboard — all staff at once
router.use("/schools/:schoolId/leaves", schoolLeaveRouter);
router.use("/schools/:schoolId/expenses", expenseRouter);

//  fee
router.use("/schools/:schoolId/fee-structures", feeStructureRouter);
router.use("/schools/:schoolId/fee-collections", feeCollectionRouter);

// notice
router.use("/schools/:schoolId/notices", noticeRouter);
// circular
router.use("/schools/:schoolId/circulars", circularRouter);
export default router;
