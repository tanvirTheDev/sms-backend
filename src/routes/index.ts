/** @format */

import { Router } from "express";

// Auth
import authRouter from "../modules/auth/routes";

// School Core
import schoolRouter from "../modules/school/routes";
import campusRouter from "../modules/campus/routes";
import wingRouter from "../modules/wing/routes";
import academicYearRouter from "../modules/academic-year/route";
import calendarRouter from "../modules/calender/routes";

// Academic
import { subjectRouter, classSubjectRouter } from "../modules/subject/routes";
import routineRouter from "../modules/routine/routes";
import promotionRouter from "../modules/promotion/routes";
import sectionRouter from "../modules/section/routes";
import classRouter from "../modules/class/routes";

// Students
import admissionRouter from "../modules/admission/routes";
import studentRouter from "../modules/students/routes";
import guardianRouter from "../modules/guardian/routes";
import studentAttendanceRouter from "../modules/student-attendance/routes";
import transferCertificateRouter from "../modules/transferCertificate/routes";

// Staff
import staffRouter from "../modules/staff/routes";
import serviceBookRouter from "../modules/serviceBook/routes";

import staffAttendanceRouter from "../modules/staff-attendance/routes";
import salaryRouter from "../modules/salary/routes";

import {
    staffLeaveRouter,
    schoolLeaveRouter,
} from "../modules/leave-staff/routes";

// Finance
import { feeStructureRouter, feeCollectionRouter } from "../modules/fee/routes";

import expenseRouter from "../modules/expense/routes";

// Communication
import noticeRouter from "../modules/notice/routes";
import circularRouter from "../modules/circular/routes";
import {
    libraryBookRouter,
    libraryIssueRouter,
} from "../modules/library/routes";
import {
    transportAssignmentRouter,
    transportRouteRouter,
    vehicleRouter,
} from "../modules/transport/routes";
import {
    publicPaymentRouter,
    schoolPaymentRouter,
} from "../modules/payments/routes";
import { examRouter, studentResultCardRouter } from "../modules/exam/routes";

import galleryRouter from "../modules/gallary/routes";
//settings

import schoolSettingsRouter from "../modules/school-settings/routes";
import systemSettingsRouter from "../modules/system-settings/routes";
import saasRouter from "../modules/saas/routes";

const router = Router({ mergeParams: true });

/* -------------------------------------------------------------------------- */
/*                                   AUTH                                     */
/* -------------------------------------------------------------------------- */

router.use("/auth", authRouter);

/* -------------------------------------------------------------------------- */
/*                                  SCHOOL                                    */
/* -------------------------------------------------------------------------- */

router.use("/schools", schoolRouter);
router.use("/schools/:schoolId/campuses", campusRouter);
router.use("/schools/:schoolId/wings", wingRouter);
router.use("/schools/:schoolId/academic-years", academicYearRouter);
router.use("/schools/:schoolId/calendar", calendarRouter);

/* -------------------------------------------------------------------------- */
/*                                 ACADEMIC                                   */
/* -------------------------------------------------------------------------- */

router.use("/schools/:schoolId/subjects", subjectRouter);
router.use("/schools/:schoolId/classes", classRouter);
router.use("/schools/:schoolId/classes/:classId", classSubjectRouter);
router.use("/schools/:schoolId/classes/:classId/routine", routineRouter);
router.use("/schools/:schoolId/classes/:classId/sections", sectionRouter);
router.use("/schools/:schoolId/promotions", promotionRouter);

/* -------------------------------------------------------------------------- */
/*                                  STUDENTS                                  */
/* -------------------------------------------------------------------------- */

router.use("/schools/:schoolId/admissions", admissionRouter);

router.use("/schools/:schoolId/students", studentRouter);

router.use("/schools/:schoolId/students/:studentId/guardians", guardianRouter);

router.use("/schools/:schoolId/student-attendance", studentAttendanceRouter);

router.use(
    "/schools/:schoolId/students/:studentId/transfer-certificate",
    transferCertificateRouter,
);

/* -------------------------------------------------------------------------- */
/*                                   STAFF                                    */
/* -------------------------------------------------------------------------- */

router.use("/schools/:schoolId/staff", staffRouter);

router.use("/schools/:schoolId/staff-attendance", staffAttendanceRouter);

router.use("/schools/:schoolId/staff/:staffId/leaves", staffLeaveRouter);

router.use("/schools/:schoolId/leaves", schoolLeaveRouter);

router.use("/schools/:schoolId/salary", salaryRouter);

router.use("/schools/:schoolId/staff/:staffId/service-book", serviceBookRouter);

/* -------------------------------------------------------------------------- */
/*                                  FINANCE                                   */
/* -------------------------------------------------------------------------- */

router.use("/schools/:schoolId/fee-structures", feeStructureRouter);

router.use("/schools/:schoolId/fee-collections", feeCollectionRouter);

router.use("/schools/:schoolId/expenses", expenseRouter);

/* -------------------------------------------------------------------------- */
/*                               COMMUNICATION                                */
/* -------------------------------------------------------------------------- */

router.use("/schools/:schoolId/notices", noticeRouter);
router.use("/schools/:schoolId/circulars", circularRouter);

/* -------------------------------------------------------------------------- */
/*                               LIBRARY                                      */
/* -------------------------------------------------------------------------- */

router.use("/schools/:schoolId/library/books", libraryBookRouter);
router.use("/schools/:schoolId/library/issues", libraryIssueRouter);

/* -------------------------------------------------------------------------- */
/*                               TRANSPORT                                      */
/* -------------------------------------------------------------------------- */
router.use("/schools/:schoolId/transport/vehicles", vehicleRouter);
router.use("/schools/:schoolId/transport/routes", transportRouteRouter);
router.use(
    "/schools/:schoolId/transport/assignments",
    transportAssignmentRouter,
);

/* -------------------------------------------------------------------------- */
/*                                   EXAMS                                    */
/* -------------------------------------------------------------------------- */

router.use("/schools/:schoolId/exams", examRouter);
router.use("/schools/:schoolId/students/:studentId", studentResultCardRouter);

/* -------------------------------------------------------------------------- */
/*                                   PAYMENTS                                    */
/* -------------------------------------------------------------------------- */
router.use("/payments", publicPaymentRouter);
router.use("/schools/:schoolId/payments", schoolPaymentRouter);

/* -------------------------------------------------------------------------- */
/*                                   SETTINGS                                    */
/* -------------------------------------------------------------------------- */

router.use("/schools/:schoolId/settings", schoolSettingsRouter);
router.use("/system/settings", systemSettingsRouter);

/* -------------------------------------------------------------------------- */
/*                                   TODOs                                    */
/* -------------------------------------------------------------------------- */

// TODO: Board Exams

/* -------------------------------------------------------------------------- */
/*                                   Gallary                                    */
/* -------------------------------------------------------------------------- */
router.use("/schools/:schoolId/gallery", galleryRouter);
/* -------------------------------------------------------------------------- */
/*                                   SAAS                                    */
/* -------------------------------------------------------------------------- */
router.use("/saas", saasRouter);

export default router;
