/** @format */

import { GradingSystem, CalendarDayType } from "../../generated/prisma/enums";

// ─── Academic Year ─────────────────────────────────────────────

export type CreateAcademicYearBody = {
    name: string;
    year: number;
    gradingSystem: "GPA_5" | "GPA_4" | "COMPETENCY";
    startDate: Date;
    endDate: Date;
    isCurrent: boolean;
};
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
    date: string; // ISO date string
    title: string;
    type: CalendarDayType;
}

export type UpdateCalendarEntryBody = Partial<CreateCalendarEntryBody>;

export interface CalendarQuery {
    month?: number;
    year?: number;
}
