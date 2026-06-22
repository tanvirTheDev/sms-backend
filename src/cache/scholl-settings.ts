/** @format */

// src/cache/school-settings.cache.ts

import {
    ReceiptNumberFormat,
    StudentIdFormat,
    AttendanceMode,
    ResultPublishMode,
    WeekStart,
} from "../generated/prisma/enums";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/AppError";
export interface SchoolSettings {
    // ── Branding ──────────────────────────────────────────────
    primaryColor: string | null;
    footerText: string | null;

    // ── Student ID ────────────────────────────────────────────
    studentIdFormat: StudentIdFormat;
    studentIdPrefix: string | null;

    // ── Fee / Receipt ─────────────────────────────────────────
    receiptNumberFormat: ReceiptNumberFormat;
    receiptPrefix: string | null;
    lateFeeEnabled: boolean;
    lateFeeAmount: number | null;
    lateFeeAfterDay: number | null;
    waivingRequiresAdmin: boolean;

    // ── Attendance ────────────────────────────────────────────
    attendanceMode: AttendanceMode;
    lateThresholdMinutes: number;
    minAttendancePercent: number;
    smsOnAbsence: boolean;

    // ── Timetable ─────────────────────────────────────────────
    weekStart: WeekStart;
    workingDaysPerWeek: number;
    classPeriodsPerDay: number;
    periodDurationMinutes: number;

    // ── Exam & Result ─────────────────────────────────────────
    resultPublishMode: ResultPublishMode;
    showGpaOnResult: boolean;
    showPositionOnResult: boolean;

    // ── Portal visibility ─────────────────────────────────────
    parentPortalEnabled: boolean;
    studentPortalEnabled: boolean;
    showFeeInPortal: boolean;
    showResultInPortal: boolean;
    showAttendanceInPortal: boolean;
    showNoticeInPortal: boolean;

    // ── SMS notifications ─────────────────────────────────────
    notifyFeeReminder: boolean;
    feeReminderDaysBefore: number;
    notifyExamSchedule: boolean;
    notifyResultPublished: boolean;
    notifyAbsence: boolean;

    // ── Library ───────────────────────────────────────────────
    libraryEnabled: boolean;
    maxBooksPerStudent: number;
    maxIssueDays: number;
    libraryFinePerDay: number;

    // ── Transport ─────────────────────────────────────────────
    transportEnabled: boolean;
}

const cache = new Map<string, { data: SchoolSettings; expiresAt: number }>();
const TTL_MS = 5 * 60 * 1000; // 5 minutes

export async function getCachedSchoolSettings(
    schoolId: string,
): Promise<SchoolSettings> {
    const now = Date.now();
    const cached = cache.get(schoolId);

    if (cached && cached.expiresAt > now) {
        return cached.data;
    }

    const row = await prisma.schoolSettings.findUnique({
        where: { schoolId },
    });

    if (!row) throw new AppError("SCHOOL_SETTINGS_NOT_FOUND", 404);

    const settings: SchoolSettings = {
        // ── Branding ──────────────────────────────────────────
        primaryColor: row.primaryColor ?? null,
        footerText: row.footerText ?? null,

        // ── Student ID ────────────────────────────────────────
        studentIdFormat: row.studentIdFormat,
        studentIdPrefix: row.studentIdPrefix ?? null,

        // ── Fee / Receipt ─────────────────────────────────────
        receiptNumberFormat: row.receiptNumberFormat,
        receiptPrefix: row.receiptPrefix ?? null,
        lateFeeEnabled: row.lateFeeEnabled,
        lateFeeAmount: row.lateFeeAmount ? Number(row.lateFeeAmount) : null,
        lateFeeAfterDay: row.lateFeeAfterDay ?? null,
        waivingRequiresAdmin: row.waivingRequiresAdmin,

        // ── Attendance ────────────────────────────────────────
        attendanceMode: row.attendanceMode,
        lateThresholdMinutes: row.lateThresholdMinutes,
        minAttendancePercent: row.minAttendancePercent,
        smsOnAbsence: row.smsOnAbsence,

        // ── Timetable ─────────────────────────────────────────
        weekStart: row.weekStart,
        workingDaysPerWeek: row.workingDaysPerWeek,
        classPeriodsPerDay: row.classPeriodsPerDay,
        periodDurationMinutes: row.periodDurationMinutes,

        // ── Exam & Result ─────────────────────────────────────
        resultPublishMode: row.resultPublishMode,
        showGpaOnResult: row.showGpaOnResult,
        showPositionOnResult: row.showPositionOnResult,

        // ── Portal visibility ─────────────────────────────────
        parentPortalEnabled: row.parentPortalEnabled,
        studentPortalEnabled: row.studentPortalEnabled,
        showFeeInPortal: row.showFeeInPortal,
        showResultInPortal: row.showResultInPortal,
        showAttendanceInPortal: row.showAttendanceInPortal,
        showNoticeInPortal: row.showNoticeInPortal,

        // ── SMS notifications ─────────────────────────────────
        notifyFeeReminder: row.notifyFeeReminder,
        feeReminderDaysBefore: row.feeReminderDaysBefore,
        notifyExamSchedule: row.notifyExamSchedule,
        notifyResultPublished: row.notifyResultPublished,
        notifyAbsence: row.notifyAbsence,

        // ── Library ───────────────────────────────────────────
        libraryEnabled: row.libraryEnabled,
        maxBooksPerStudent: row.maxBooksPerStudent,
        maxIssueDays: row.maxIssueDays,
        libraryFinePerDay: Number(row.libraryFinePerDay),

        // ── Transport ─────────────────────────────────────────
        transportEnabled: row.transportEnabled,
    };

    cache.set(schoolId, { data: settings, expiresAt: now + TTL_MS });

    return settings;
}

export function invalidateSchoolSettingsCache(schoolId: string): void {
    cache.delete(schoolId);
}
