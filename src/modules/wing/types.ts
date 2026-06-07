/** @format */

import { Wing, Shift } from "../../generated/prisma/enums";

// ─── Request Bodies ────────────────────────────────────────────

// ─── Wing ──────────────────────────────────────────────────────

export interface CreateWingBody {
    wing: Wing;
    campusId?: string;
    shift?: Shift;
    startTime?: string;
    endTime?: string;
    isActive?: boolean;
}

export type UpdateWingBody = Partial<CreateWingBody>;

// ─── Query Params ──────────────────────────────────────────────

export interface ListSchoolsQuery {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: boolean;
}

export interface SchoolDashboardStats {
    totalStudents: number;
    totalStaff: number;
    todayStudentAttendance: {
        present: number;
        absent: number;
        late: number;
        percentage: number;
    };
    totalFeeDue: number;
    upcomingExams: {
        id: string;
        name: string;
        startDate: Date;
        examType: string;
    }[];
    activeNotices: number;
}
