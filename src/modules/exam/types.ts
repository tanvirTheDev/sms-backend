/** @format */

import { ExamType, SubjectGroup } from "../../generated/prisma/enums";


// ─── Exam Schedule ───────────────────────────────────────────────

export interface CreateExamScheduleInput {
    academicYearId: string;
    classId: string;
    examType: ExamType;
    name: string;
    startDate: Date;
    endDate: Date;
    isPublished?: boolean;
}

export interface UpdateExamScheduleInput {
    examType?: ExamType;
    name?: string;
    startDate?: Date;
    endDate?: Date;
    isPublished?: boolean;
}

export interface PublishExamScheduleInput {
    isPublished: boolean;
}

export interface ListExamSchedulesQuery {
    academicYearId?: string;
    classId?: string;
    examType?: ExamType;
}

export interface ExamScheduleResponse {
    id: string;
    schoolId: string;
    academicYearId: string;
    classId: string;
    examType: ExamType;
    name: string;
    startDate: Date;
    endDate: Date;
    resultPublishedAt: Date | null;
    isPublished: boolean;
    createdAt: Date;
}

// ─── Exam Result ─────────────────────────────────────────────────

export interface ExamResultRecord {
    studentId: string;
    subjectId: string;
    theoryMarks?: number | null;
    practicalMarks?: number | null;
    marksObtained: number;
    isAbsent?: boolean;
    isPracticalAbsent?: boolean;
    teacherComment?: string;
}

export interface BulkUpsertResultsInput {
    sectionId: string;
    results: ExamResultRecord[];
}

export interface ListExamResultsQuery {
    sectionId?: string;
    subjectGroup?: SubjectGroup;
}

export interface PublishExamResultsInput {
    isPublished: boolean;
}

export interface ExamResultResponse {
    id: string;
    examScheduleId: string;
    studentId: string;
    sectionId: string;
    subjectId: string;
    theoryMarks: number | null;
    practicalMarks: number | null;
    marksObtained: number;
    grade: string | null;
    gpa: number | null;
    isAbsent: boolean;
    isPracticalAbsent: boolean;
    teacherComment: string | null;
    createdAt: Date;
    updatedAt: Date;
}

// ─── Student Result Card ────────────────────────────────────────

export interface ResultCardQuery {
    academicYearId?: string;
}

export interface ResultCardEntry {
    examSchedule: {
        id: string;
        name: string;
        examType: ExamType;
        startDate: Date;
        resultPublishedAt: Date | null;
    };
    subject: {
        id: string;
        name: string;
        nameBn: string | null;
        fullMarks: number;
        passMarks: number;
    };
    theoryMarks: number | null;
    practicalMarks: number | null;
    marksObtained: number;
    grade: string | null;
    gpa: number | null;
    isAbsent: boolean;
    isPracticalAbsent: boolean;
    teacherComment: string | null;
}

// ─── Grading (GPA-5 system, used for SSC/HSC level) ─────────────

export interface GradeResult {
    grade: string;
    gpa: number;
}
