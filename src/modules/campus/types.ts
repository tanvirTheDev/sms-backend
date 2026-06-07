/** @format */

// ─── Campus ────────────────────────────────────────────────────

export interface CreateCampusBody {
    name: string;
    address: string;
    phone?: string;
    isMain?: boolean;
}

export type UpdateCampusBody = Partial<CreateCampusBody>;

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
