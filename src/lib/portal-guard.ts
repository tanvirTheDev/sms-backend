/** @format */

import { UserRole } from "../generated/prisma/enums";
import { SchoolSettingsResponse } from "../modules/school-settings/types";

// lib/portal-guard.ts
type PortalFeature = "fee" | "result" | "attendance" | "notice";

export function assertPortalAccess(
    settings: SchoolSettingsResponse,
    feature: PortalFeature,
    role: UserRole,
) {
    if (!["STUDENT", "PARENT", "GUARDIAN"].includes(role)) return; // staff always pass
    const map = {
        fee: settings.showFeeInPortal,
        result: settings.showResultInPortal,
        attendance: settings.showAttendanceInPortal,
        notice: settings.showNoticeInPortal,
    };
    if (!map[feature]) throw "PORTAL_FEATURE_DISABLED";
}
