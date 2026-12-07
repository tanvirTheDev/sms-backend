"use strict";
/** @format */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
// Auth
const routes_1 = __importDefault(require("../modules/auth/routes"));
// School Core
const routes_2 = __importDefault(require("../modules/school/routes"));
const routes_3 = __importDefault(require("../modules/campus/routes"));
const routes_4 = __importDefault(require("../modules/wing/routes"));
const route_1 = __importDefault(require("../modules/academic-year/route"));
const routes_5 = __importDefault(require("../modules/calender/routes"));
// Academic
const routes_6 = require("../modules/subject/routes");
const routes_7 = __importDefault(require("../modules/routine/routes"));
const routes_8 = __importDefault(require("../modules/promotion/routes"));
const routes_9 = __importDefault(require("../modules/section/routes"));
const routes_10 = __importDefault(require("../modules/class/routes"));
// Students
const routes_11 = __importDefault(require("../modules/students/routes"));
const routes_12 = __importDefault(require("../modules/guardian/routes"));
const routes_13 = __importDefault(require("../modules/student-attendance/routes"));
const routes_14 = __importDefault(require("../modules/transferCertificate/routes"));
// Staff
const routes_15 = __importDefault(require("../modules/staff/routes"));
const routes_16 = __importDefault(require("../modules/serviceBook/routes"));
const routes_17 = __importDefault(require("../modules/staff-attendance/routes"));
const routes_18 = __importDefault(require("../modules/salary/routes"));
const routes_19 = require("../modules/leave-staff/routes");
// Finance
const routes_20 = require("../modules/fee/routes");
const routes_21 = __importDefault(require("../modules/expense/routes"));
// Communication
const routes_22 = __importDefault(require("../modules/notice/routes"));
const routes_23 = __importDefault(require("../modules/circular/routes"));
const routes_24 = require("../modules/library/routes");
const routes_25 = require("../modules/transport/routes");
const routes_26 = require("../modules/payments/routes");
const routes_27 = require("../modules/exam/routes");
const routes_28 = __importDefault(require("../modules/gallary/routes"));
//settings
const routes_29 = __importDefault(require("../modules/school-settings/routes"));
const routes_30 = __importDefault(require("../modules/system-settings/routes"));
const routes_31 = __importDefault(require("../modules/saas/routes"));
const router = (0, express_1.Router)({ mergeParams: true });
/* -------------------------------------------------------------------------- */
/*                                   AUTH                                     */
/* -------------------------------------------------------------------------- */
router.use("/auth", routes_1.default);
/* -------------------------------------------------------------------------- */
/*                                  SCHOOL                                    */
/* -------------------------------------------------------------------------- */
router.use("/schools", routes_2.default);
router.use("/schools/:schoolId/campuses", routes_3.default);
router.use("/schools/:schoolId/wings", routes_4.default);
router.use("/schools/:schoolId/academic-years", route_1.default);
router.use("/schools/:schoolId/calendar", routes_5.default);
/* -------------------------------------------------------------------------- */
/*                                 ACADEMIC                                   */
/* -------------------------------------------------------------------------- */
router.use("/schools/:schoolId/subjects", routes_6.subjectRouter);
router.use("/schools/:schoolId/classes", routes_10.default);
router.use("/schools/:schoolId/classes/:classId", routes_6.classSubjectRouter);
router.use("/schools/:schoolId/classes/:classId/routine", routes_7.default);
router.use("/schools/:schoolId/classes/:classId/sections", routes_9.default);
router.use("/schools/:schoolId/promotions", routes_8.default);
/* -------------------------------------------------------------------------- */
/*                                  STUDENTS                                  */
/* -------------------------------------------------------------------------- */
router.use("/schools/:schoolId/students", routes_11.default);
router.use("/schools/:schoolId/students/:studentId/guardians", routes_12.default);
router.use("/schools/:schoolId/student-attendance", routes_13.default);
router.use("/schools/:schoolId/students/:studentId/transfer-certificate", routes_14.default);
/* -------------------------------------------------------------------------- */
/*                                   STAFF                                    */
/* -------------------------------------------------------------------------- */
router.use("/schools/:schoolId/staff", routes_15.default);
router.use("/schools/:schoolId/staff-attendance", routes_17.default);
router.use("/schools/:schoolId/staff/:staffId/leaves", routes_19.staffLeaveRouter);
router.use("/schools/:schoolId/leaves", routes_19.schoolLeaveRouter);
router.use("/schools/:schoolId/salary", routes_18.default);
router.use("/schools/:schoolId/staff/:staffId/service-book", routes_16.default);
/* -------------------------------------------------------------------------- */
/*                                  FINANCE                                   */
/* -------------------------------------------------------------------------- */
router.use("/schools/:schoolId/fee-structures", routes_20.feeStructureRouter);
router.use("/schools/:schoolId/fee-collections", routes_20.feeCollectionRouter);
router.use("/schools/:schoolId/expenses", routes_21.default);
/* -------------------------------------------------------------------------- */
/*                               COMMUNICATION                                */
/* -------------------------------------------------------------------------- */
router.use("/schools/:schoolId/notices", routes_22.default);
router.use("/schools/:schoolId/circulars", routes_23.default);
/* -------------------------------------------------------------------------- */
/*                               LIBRARY                                      */
/* -------------------------------------------------------------------------- */
router.use("/schools/:schoolId/library/books", routes_24.libraryBookRouter);
router.use("/schools/:schoolId/library/issues", routes_24.libraryIssueRouter);
/* -------------------------------------------------------------------------- */
/*                               TRANSPORT                                      */
/* -------------------------------------------------------------------------- */
router.use("/schools/:schoolId/transport/vehicles", routes_25.vehicleRouter);
router.use("/schools/:schoolId/transport/routes", routes_25.transportRouteRouter);
router.use("/schools/:schoolId/transport/assignments", routes_25.transportAssignmentRouter);
/* -------------------------------------------------------------------------- */
/*                                   EXAMS                                    */
/* -------------------------------------------------------------------------- */
router.use("/schools/:schoolId/exams", routes_27.examRouter);
router.use("/schools/:schoolId/students/:studentId", routes_27.studentResultCardRouter);
/* -------------------------------------------------------------------------- */
/*                                   PAYMENTS                                    */
/* -------------------------------------------------------------------------- */
router.use("/payments", routes_26.publicPaymentRouter);
router.use("/schools/:schoolId/payments", routes_26.schoolPaymentRouter);
/* -------------------------------------------------------------------------- */
/*                                   SETTINGS                                    */
/* -------------------------------------------------------------------------- */
router.use("/schools/:schoolId/settings", routes_29.default);
router.use("/system/settings", routes_30.default);
/* -------------------------------------------------------------------------- */
/*                                   TODOs                                    */
/* -------------------------------------------------------------------------- */
// TODO: Board Exams
/* -------------------------------------------------------------------------- */
/*                                   Gallary                                    */
/* -------------------------------------------------------------------------- */
router.use("/schools/:schoolId/gallery", routes_28.default);
/* -------------------------------------------------------------------------- */
/*                                   SAAS                                    */
/* -------------------------------------------------------------------------- */
router.use("/saas", routes_31.default);
exports.default = router;
//# sourceMappingURL=index.js.map