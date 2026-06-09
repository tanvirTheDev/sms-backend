/** @format */

import {
    AttendanceStatus,
    Gender,
    ManagementType,
    StaffRole,
} from "../../generated/prisma/enums";

export interface StaffResponse {
    id: string;
    schoolId: string;
    userId: string;
    employeeId: string | null;
    name: string;
    nameBn: string | null;
    phone: string;
    gender: Gender;
    designation: string;
    role: StaffRole;
    mpoStatus: ManagementType;
    joiningDate: Date;
    isActive: boolean;
}

// ─── Staff Attendance ────────────────────────────────────────────

export interface StaffAttendanceRecord {
    staffId: string;
    status: AttendanceStatus;
    note?: string;
}

export interface BulkStaffAttendanceInput {
    date: string;
    records: StaffAttendanceRecord[];
}

export interface ListStaffAttendanceQuery {
    date?: string;
    month?: number;
    year?: number;
    staffId?: string;
}
