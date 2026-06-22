/** @format */
import { z } from "zod";
import { listSchoolSearchSchema } from "./schema";

import {
    InstitutionType,
    InstitutionLevel,
    ManagementType,
    MediumOfInstruction,
    InstitutionGender,
    BoardAffiliation,
    LocationType,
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

export type ListSchoolSearchQuery = z.infer<
    typeof listSchoolSearchSchema
>["query"];

export interface SchoolSearchResult {
    id: string;
    name: string;
    nameBn: string | null;
    district: string;
    logoUrl: string | null;
}

// ─── Logo Upload ────────────────────────────────────────────────

export interface SchoolLogoUploadResult {
    logoUrl: string;
}
