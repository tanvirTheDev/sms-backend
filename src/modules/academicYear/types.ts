import { GradingSystem, CalendarDayType } from "../../generated/prisma";

// ─── Academic Year ─────────────────────────────────────────────

export interface CreateAcademicYearBody {
    name: string;          // e.g. "2025"
    year: number;          // e.g. 2025
    gradingSystem?: GradingSystem;
    startDate: string;     // ISO date string
    endDate: string;
    isCurrent?: boolean;
}

export type UpdateAcademicYearBody = Partial<CreateAcademicYearBody>;

export interface AcademicYearResponse {
    id: string;
    schoolId: string;
    name: string;
    year: number;
    gradingSystem: GradingSystem;
    startDate: Date;
    endDate: Date;
    isCurrent: boolean;
    createdAt: Date;
}

// ─── School Calendar ───────────────────────────────────────────

export interface CreateCalendarEntryBody {
    date: string;           // ISO date string
    title: string;
    type: CalendarDayType;
}

export type UpdateCalendarEntryBody = Partial<CreateCalendarEntryBody>;

export interface CalendarQuery {
    month?: number;
    year?: number;
}