/** @format */
import {
    Gender,
    Religion,
    BloodGroup,
    SubjectGroup,
} from "../../generated/prisma/enums";

import { AttendanceStatus, AttendanceMode } from "../../generated/prisma/enums";
// ─── Input types ──────────────────────────────────────────────

export interface StudentAttendanceRecord {
    studentId: string;
    status: AttendanceStatus;
    note?: string;
    arrivalTime?: string; // "HH:mm" — only for QR/biometric sources
}

export interface BulkStudentAttendanceInput {
    sectionId: string;
    date: string; // ISO string from HTTP — service converts to Date
    source?: AttendanceMode;
    records: StudentAttendanceRecord[];
}
export interface IdCardData {
    studentName: string;
    studentNameBn: string | null;
    studentRollId: string;
    photoUrl: string | null;
    schoolName: string;
    schoolLogo: string | null;
    primaryColor: string;
    className: string;
    sectionName: string;
    bloodGroup: string | null;
    dateOfBirth: string | null; // pre-formatted for the card template
    qrDataUrl: string;
    issuedAt: string;
    validUntil: string;
}

export interface CreateStudentInput {
    name: string;
    nameBn?: string;
    birthRegNo?: string;
    nid?: string;
    gender: Gender;
    religion?: Religion;
    bloodGroup?: BloodGroup;
    dateOfBirth?: Date;
    photo?: string; // Cloudinary URL — set by controller after upload
    address?: string;
    sectionId: string;
    subjectGroup?: SubjectGroup;
    previousSchool?: string;
    password: string;
}

export interface UpdateStudentInput {
    name?: string;
    nameBn?: string;
    birthRegNo?: string;
    nid?: string;
    boardRollNo?: string;
    boardRegNo?: string;
    gender?: Gender;
    religion?: Religion;
    bloodGroup?: BloodGroup;
    dateOfBirth?: Date;
    photo?: string; // Cloudinary URL — set by controller after upload
    address?: string;
    sectionId?: string;
    subjectGroup?: SubjectGroup;
    previousSchool?: string;
}

export interface DropStudentInput {
    dropReason: string;
}

export interface ListStudentsQuery {
    page: number;
    limit: number;
    search?: string;
    sectionId?: string;
    classId?: string;
    subjectGroup?: SubjectGroup;
    isActive?: boolean;
}

// ─── Response types ───────────────────────────────────────────

export interface StudentSummary {
    id: string;
    schoolId: string;
    studentId: string;
    name: string;
    nameBn: string | null;
    gender: Gender;
    photo: string | null;
    sectionId: string;
    subjectGroup: SubjectGroup;
    isActive: boolean;
    createdAt: Date;
    section: {
        name: string;
        class: { name: string };
    };
}

export interface StudentDetail extends StudentSummary {
    birthRegNo: string | null;
    nid: string | null;
    boardRollNo: string | null;
    boardRegNo: string | null;
    religion: Religion | null;
    bloodGroup: BloodGroup | null;
    dateOfBirth: Date | null;
    address: string | null;
    previousSchool: string | null;
    guardians: GuardianDetail[];
    idCard: IdCardDetail | null;
    transportAssignment: TransportAssignmentDetail | null;
}

export interface GuardianDetail {
    id: string;
    relation: string;
    name: string;
    nameBn: string | null;
    phone: string;
    occupation: string | null;
    monthlyIncome: number | null;
    isEmergency: boolean;
}

export interface IdCardDetail {
    issuedAt: Date;
    expiresAt: Date | null;
    cardUrl: string | null;
}

export interface TransportAssignmentDetail {
    stopName: string;
    route: { id: string; name: string; fare: unknown };
}
