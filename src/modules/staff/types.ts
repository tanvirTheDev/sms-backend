/** @format */

import { AttendanceStatus, BloodGroup, Gender, LeaveStatus, LeaveType, ManagementType, PaymentMethod, Religion, ServiceBookEntryType, StaffRole } from "../../generated/prisma/enums";

// ─── Staff ───────────────────────────────────────────────────────

export interface CreateStaffInput {
    name: string;
    nameBn?: string;
    nid?: string;
    phone: string;
    email?: string;
    password: string;
    gender: Gender;
    religion?: Religion;
    bloodGroup?: BloodGroup;
    dateOfBirth?: Date;
    photo?: string;
    address?: string;
    designation: string;
    role: StaffRole;
    mpoStatus?: ManagementType;
    mpoIndex?: string;
    joiningDate: Date;
    employeeId?: string;
    indexNo?: string;
    tin?: string;
    subjectSpec?: string;
}

export interface UpdateStaffInput {
    name?: string;
    nameBn?: string;
    nid?: string;
    phone?: string;
    email?: string;
    gender?: Gender;
    religion?: Religion;
    bloodGroup?: BloodGroup;
    dateOfBirth?: Date;
    photo?: string;
    address?: string;
    designation?: string;
    role?: StaffRole;
    mpoStatus?: ManagementType;
    mpoIndex?: string;
    joiningDate?: Date;
    employeeId?: string;
    indexNo?: string;
    tin?: string;
    subjectSpec?: string;
}

export interface ListStaffQuery {
    page?: number;
    limit?: number;
    search?: string;
    role?: StaffRole;
    isActive?: boolean;
}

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

// ─── Service Book ────────────────────────────────────────────────

export interface CreateServiceBookEntryInput {
    type: ServiceBookEntryType;
    date: Date;
    description: string;
    orderRef?: string;
    attachment?: string;
}

export interface UpdateServiceBookEntryInput extends Partial<CreateServiceBookEntryInput> {}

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

// ─── Leave ───────────────────────────────────────────────────────

export interface CreateLeaveApplicationInput {
    type: LeaveType;
    fromDate: string;
    toDate: string;
    days: number;
    year?: number;
    reason: string;
}

export interface ReviewLeaveInput {
    status: "APPROVED" | "REJECTED";
    reviewNote?: string;
}

export interface ListLeaveQuery {
    status?: LeaveStatus;
    year?: number;
}

// ─── Salary ──────────────────────────────────────────────────────

export interface CreateSalaryRecordInput {
    staffId: string;
    academicYearId: string;
    month: number;
    year: number;
    isMPOEligible?: boolean;
    mpoAmount?: number;
    schoolAmount?: number;
    bonus?: number;
    deduction?: number;
    netAmount: number;
    isPaid?: boolean;
    paymentMethod?: PaymentMethod;
    note?: string;
}

export interface UpdateSalaryRecordInput extends Partial<CreateSalaryRecordInput> {}

export interface ListSalaryQuery {
    staffId?: string;
    month?: number;
    year?: number;
    isPaid?: boolean;
}

// ─── Pagination ──────────────────────────────────────────────────

export interface PaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}
