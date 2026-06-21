/** @format */

import { z } from "zod";
import {
    WeekStart,
    AttendanceMode,
    ReceiptNumberFormat,
    ResultPublishMode,
    StudentIdFormat,
    CounterType,
} from "../../generated/prisma/enums";

// ─── Body shape (all optional for PATCH) ───────────────────────

const schoolSettingsShape = z.object({
    // Timetable
    weekStart: z.nativeEnum(WeekStart).optional(),
    workingDaysPerWeek: z.number().int().min(1).max(7).optional(),
    classPeriodsPerDay: z.number().int().min(1).max(15).optional(),
    periodDurationMinutes: z.number().int().min(15).max(120).optional(),

    // Attendance
    attendanceMode: z.nativeEnum(AttendanceMode).optional(),
    lateThresholdMinutes: z.number().int().min(0).max(60).optional(),
    minAttendancePercent: z.number().int().min(0).max(100).optional(),
    smsOnAbsence: z.boolean().optional(),

    // Student ID
    studentIdFormat: z.nativeEnum(StudentIdFormat).optional(),
    studentIdPrefix: z.string().max(10).nullable().optional(),

    // Fee / Receipt
    receiptNumberFormat: z.nativeEnum(ReceiptNumberFormat).optional(),
    receiptPrefix: z.string().max(10).nullable().optional(),
    lateFeeEnabled: z.boolean().optional(),
    lateFeeAmount: z.number().positive().nullable().optional(),
    lateFeeAfterDay: z.number().int().min(1).max(31).nullable().optional(),
    waivingRequiresAdmin: z.boolean().optional(),

    // Exam & Result
    resultPublishMode: z.nativeEnum(ResultPublishMode).optional(),
    showGpaOnResult: z.boolean().optional(),
    showPositionOnResult: z.boolean().optional(),

    // Library
    libraryEnabled: z.boolean().optional(),
    maxBooksPerStudent: z.number().int().min(1).max(20).optional(),
    maxIssueDays: z.number().int().min(1).max(60).optional(),
    libraryFinePerDay: z.number().min(0).optional(),

    // Transport
    transportEnabled: z.boolean().optional(),

    // Portal visibility
    parentPortalEnabled: z.boolean().optional(),
    studentPortalEnabled: z.boolean().optional(),
    showFeeInPortal: z.boolean().optional(),
    showResultInPortal: z.boolean().optional(),
    showAttendanceInPortal: z.boolean().optional(),
    showNoticeInPortal: z.boolean().optional(),

    // SMS notifications
    notifyFeeReminder: z.boolean().optional(),
    feeReminderDaysBefore: z.number().int().min(1).max(30).optional(),
    notifyExamSchedule: z.boolean().optional(),
    notifyResultPublished: z.boolean().optional(),
    notifyAbsence: z.boolean().optional(),

    // Branding
    primaryColor: z
        .string()
        .regex(/^#[0-9a-fA-F]{6}$/, "Must be a valid hex colour e.g. #1a7c4f")
        .nullable()
        .optional(),
    footerText: z.string().max(500).nullable().optional(),
});

// GET  /schools/:schoolId/settings
export const getSchoolSettingsSchema = z.object({
    params: z.object({ schoolId: z.string().cuid() }),
});

// PATCH /schools/:schoolId/settings
export const updateSchoolSettingsSchema = z.object({
    params: z.object({ schoolId: z.string().cuid() }),
    body: schoolSettingsShape,
});

// GET  /schools/:schoolId/settings/counters
export const getCountersSchema = z.object({
    params: z.object({ schoolId: z.string().cuid() }),
});

// PATCH /schools/:schoolId/settings/counters/reset
export const resetCounterSchema = z.object({
    params: z.object({ schoolId: z.string().cuid() }),
    body: z.object({
        counterType: z.nativeEnum(CounterType),
        resetToValue: z.number().int().min(0).default(0),
    }),
});

export type UpdateSchoolSettingsInput = z.infer<
    typeof updateSchoolSettingsSchema
>["body"];

export type ResetCounterInput = z.infer<typeof resetCounterSchema>["body"];
