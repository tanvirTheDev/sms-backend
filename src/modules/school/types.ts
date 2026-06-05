/** @format */

import {
    InstitutionType,
    InstitutionLevel,
    ManagementType,
    MediumOfInstruction,
    InstitutionGender,
    BoardAffiliation,
    LocationType,
    Wing,
    Shift,
} from "../../generated/prisma/enums";

// ─── Request Bodies ────────────────────────────────────────────

export interface CreateSchoolBody {
    name: string;
    nameBn?: string;
    slug: string;
    eiin?: string;
    banbisCode?: string;
    recognitionNo?: string;
    managementType: ManagementType;
    institutionType: InstitutionType;
    level: InstitutionLevel;
    medium: MediumOfInstruction;
    gender: InstitutionGender;
    boardAffiliation?: BoardAffiliation;
    establishedYear?: number;
    phone: string;
    email?: string;
    address: string;
    division: string;
    district: string;
    upazila: string;
    unionParishad?: string;
    ward?: string;
    postCode?: string;
    locationType: LocationType;
    logoUrl?: string;
}

export type UpdateSchoolBody = Partial<CreateSchoolBody>;

// ─── Campus ────────────────────────────────────────────────────

export interface CreateCampusBody {
    name: string;
    address: string;
    phone?: string;
    isMain?: boolean;
}

export type UpdateCampusBody = Partial<CreateCampusBody>;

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
