/** @format */

import { SchoolSettings } from "../generated/prisma/client";
import { AppError } from "../utils/AppError";

type PortalFeature = "fee" | "result" | "attendance" | "notice";
type PortalRole = "STUDENT" | "PARENT" | "GUARDIAN";

const PORTAL_ROLES: string[] = ["STUDENT", "PARENT", "GUARDIAN"];

const FEATURE_FLAG_MAP: Record<PortalFeature, keyof SchoolSettings> = {
    fee: "showFeeInPortal",
    result: "showResultInPortal",
    attendance: "showAttendanceInPortal",
    notice: "showNoticeInPortal",
};

export function assertPortalAccess(
    settings: SchoolSettings,
    feature: PortalFeature,
    role: string,
): void {
    // Staff roles (ADMIN, TEACHER, ACCOUNTANT …) always pass
    if (!PORTAL_ROLES.includes(role)) return;

    const flag = FEATURE_FLAG_MAP[feature];
    if (!settings[flag]) {
        throw new AppError("PORTAL_FEATURE_DISABLED", 403);
    }
}

// Also guard parentPortalEnabled / studentPortalEnabled at the top level
// src/lib/portal-guard.ts — add this second function

export function assertPortalEnabled(
    settings: SchoolSettings,
    role: string,
): void {
    if (role === "STUDENT" && !settings.studentPortalEnabled) {
        throw new AppError("STUDENT_PORTAL_DISABLED", 403);
    }
    if (role === "PARENT" || role === "GUARDIAN") {
        if (!settings.parentPortalEnabled) {
            throw new AppError("PARENT_PORTAL_DISABLED", 403);
        }
    }
}

//TODO:
// // fee.service.ts
// async getStudentFees(schoolId: string, requesterRole: string, studentId: string) {
//     const settings = await getCachedSchoolSettings(schoolId);

//     assertPortalAccess(settings, "fee", requesterRole);

//     // ... rest of fee logic
// }

// // result.service.ts
// async getStudentResult(schoolId: string, requesterRole: string, studentId: string) {
//     const settings = await getCachedSchoolSettings(schoolId);

//     assertPortalAccess(settings, "result", requesterRole);

//     // ... rest of result logic
// }

// // attendance.service.ts
// async getStudentAttendance(schoolId: string, requesterRole: string, studentId: string) {
//     const settings = await getCachedSchoolSettings(schoolId);

//     assertPortalAccess(settings, "attendance", requesterRole);

//     // ... rest of attendance logic
// }

// Call this first before any portal route hits a service
// assertPortalEnabled(settings, requesterRole);
// assertPortalAccess(settings, "fee", requesterRole);
