/** @format */

import type {
    WeekStart,
    AttendanceMode,
    ReceiptNumberFormat,
    ResultPublishMode,
    StudentIdFormat,
    CounterType,
} from "../../generated/prisma/enums";

export interface SchoolSettingsResponse {
    id: string;
    schoolId: string;

    // Timetable
    weekStart: WeekStart;
    workingDaysPerWeek: number;
    classPeriodsPerDay: number;
    periodDurationMinutes: number;

    // Attendance
    attendanceMode: AttendanceMode;
    lateThresholdMinutes: number;
    minAttendancePercent: number;
    smsOnAbsence: boolean;

    // Student ID
    studentIdFormat: StudentIdFormat;
    studentIdPrefix: string | null;

    // Fee / Receipt
    receiptNumberFormat: ReceiptNumberFormat;
    receiptPrefix: string | null;
    lateFeeEnabled: boolean;
    lateFeeAmount: number | null;
    lateFeeAfterDay: number | null;
    waivingRequiresAdmin: boolean;

    // Exam & Result
    resultPublishMode: ResultPublishMode;
    showGpaOnResult: boolean;
    showPositionOnResult: boolean;

    // Library
    libraryEnabled: boolean;
    maxBooksPerStudent: number;
    maxIssueDays: number;
    libraryFinePerDay: number;

    // Transport
    transportEnabled: boolean;

    // Portal visibility
    parentPortalEnabled: boolean;
    studentPortalEnabled: boolean;
    showFeeInPortal: boolean;
    showResultInPortal: boolean;
    showAttendanceInPortal: boolean;
    showNoticeInPortal: boolean;

    // SMS notifications
    notifyFeeReminder: boolean;
    feeReminderDaysBefore: number;
    notifyExamSchedule: boolean;
    notifyResultPublished: boolean;
    notifyAbsence: boolean;

    // Branding
    primaryColor: string | null;
    footerText: string | null;

    updatedAt: Date;
}

export interface SchoolCounterResponse {
    id: string;
    schoolId: string;
    counterType: CounterType;
    lastValue: number;
    prefix: string | null;
    year: number | null;
}
