/** @format */

import {
    BloodGroup,
    Gender,
    Religion,
    SubjectGroup,
    GuardianRelation,
    AttendanceStatus,
    PromotionStatus,
    TransferStatus,
} from "../../generated/prisma/enums";

// ─── Student ────────────────────────────────────────────────────

export interface CreateStudentInput {
    name: string;
    nameBn?: string;
    birthRegNo?: string;
    nid?: string;
    gender: Gender;
    religion?: Religion;
    bloodGroup?: BloodGroup;
    dateOfBirth?: Date;
    photo?: string;
    address?: string;
    sectionId: string;
    subjectGroup?: SubjectGroup;
    previousSchool?: string;
    password: string;
    studentId?: string;
}

export interface UpdateStudentInput {
    name?: string;
    nameBn?: string;
    birthRegNo?: string;
    nid?: string;
    gender?: Gender;
    religion?: Religion;
    bloodGroup?: BloodGroup;
    dateOfBirth?: Date;
    photo?: string;
    address?: string;
    sectionId?: string;
    subjectGroup?: SubjectGroup;
    previousSchool?: string;
}

export interface DropStudentInput {
    dropReason: string;
}

export interface ListStudentsQuery {
    page?: number;
    limit?: number;
    search?: string;
    sectionId?: string;
    classId?: string;
    subjectGroup?: SubjectGroup;
    isActive?: boolean;
}

export interface StudentResponse {
    id: string;
    schoolId: string;
    studentId: string;
    name: string;
    nameBn: string | null;
    gender: Gender;
    sectionId: string;
    subjectGroup: SubjectGroup;
    isActive: boolean;
    createdAt: Date;
}

// ─── Guardian ────────────────────────────────────────────────────

export interface CreateGuardianInput {
    relation: GuardianRelation;
    name: string;
    nameBn?: string;
    nid?: string;
    phone: string;
    occupation?: string;
    monthlyIncome?: number;
    education?: string;
    isEmergency?: boolean;
}

export interface UpdateGuardianInput extends Partial<CreateGuardianInput> {}

// ─── Student Attendance ─────────────────────────────────────────

import { AttendanceMode } from "../../generated/prisma/enums";

export type AttendanceSource = AttendanceMode;

export interface AttendanceRecord {
    studentId: string;
    status: AttendanceStatus;
    note?: string;
    arrivalTime?: string;
}

export interface BulkStudentAttendanceInput {
    sectionId: string;
    date: string;
    source?: AttendanceSource; // defaults to "manual" if omitted
    records: AttendanceRecord[];
}

export interface ListAttendanceQuery {
    sectionId: string;
    date?: string;
    month?: number;
    year?: number;
}

// ─── Promotion ─────────────────────────────────────────────────

export interface PromotionRecord {
    studentId: string;
    status: PromotionStatus;
    toSectionId?: string;
    groupAssigned?: SubjectGroup;
}

export interface BulkPromotionInput {
    academicYearId: string;
    fromSectionId: string;
    records: PromotionRecord[];
}

export interface UpdateGroupInput {
    groupAssigned: SubjectGroup;
    groupChangeLog: string;
}

// ─── Transfer Certificate ───────────────────────────────────────

export interface TransferCertificateInput {
    reason?: string;
    lastClassStudied?: string;
    lastExamResult?: string;
    conductGrade?: string;
    characterIssued?: boolean;
}

export interface UpdateTransferStatusInput {
    status: TransferStatus;
}

// ─── Pagination ─────────────────────────────────────────────────

export interface PaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}
