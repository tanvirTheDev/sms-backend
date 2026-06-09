/** @format */

import {
    BloodGroup,
    Gender,
    ManagementType,
    Religion,
    StaffRole,
} from "../../generated/prisma/enums";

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
