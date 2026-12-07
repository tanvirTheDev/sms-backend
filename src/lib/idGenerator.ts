/** @format */

import { prisma } from "./prisma";
import { AppError } from "../utils/AppError";
import {
    CounterType,
    StudentIdFormat,
    ReceiptNumberFormat,
} from "../generated/prisma/enums"; // adjust to your generator output path

// ════════════════════════════════════════════════════════════
// SCHOOL SETTINGS
// ════════════════════════════════════════════════════════════

export async function getSchoolSettings(schoolId: string) {
    const settings = await prisma.schoolSettings.findUnique({
        where: { schoolId },
    });

    return {
        studentIdFormat: settings?.studentIdFormat ?? StudentIdFormat.YEAR_SEQ,
        studentIdPrefix: settings?.studentIdPrefix ?? null,
        receiptNumberFormat:
            settings?.receiptNumberFormat ??
            ReceiptNumberFormat.YEAR_SEQUENTIAL,
        receiptPrefix: settings?.receiptPrefix ?? null,
    };
}

// ════════════════════════════════════════════════════════════
// PERIOD KEY
// ════════════════════════════════════════════════════════════
// `0` is the sentinel for "never resets — one continuous sequence".
// Never pass `null` here. Postgres treats every NULL as distinct in
// a unique index, so an upsert keyed on a null year would never find
// a "conflict" with the previous row — it'd silently INSERT a fresh
// counter every call instead of incrementing, and every record would
// get seq = 1 forever.

const YEAR_SCOPED_STUDENT_FORMATS: StudentIdFormat[] = [
    StudentIdFormat.YEAR_SEQ,
    StudentIdFormat.SHORT_YEAR_SEQ,
    StudentIdFormat.EIIN_YEAR_SEQ,
    StudentIdFormat.PREFIX_YEAR_SEQ,
];
// NOT year-scoped: PREFIX_SEQ, SEQ_ONLY → period key = 0
// CUSTOM never reaches this function — see the guard in generateNextStudentId.

function getStudentIdPeriodKey(
    format: StudentIdFormat,
    academicYear: number,
): number {
    if (!YEAR_SCOPED_STUDENT_FORMATS.includes(format)) return 0;
    return academicYear;
}

function getReceiptPeriodKey(format: ReceiptNumberFormat): number {
    const now = new Date();
    switch (format) {
        case ReceiptNumberFormat.SEQUENTIAL:
            return 0;
        case ReceiptNumberFormat.YEAR_SEQUENTIAL:
            return now.getFullYear();
        case ReceiptNumberFormat.YEAR_MONTH_SEQ:
            return now.getFullYear() * 100 + (now.getMonth() + 1);
        default: {
            const _exhaustive: never = format;
            throw new Error(`Unhandled ReceiptNumberFormat: ${format}`);
        }
    }
}

// ════════════════════════════════════════════════════════════
// ATOMIC COUNTER
// ════════════════════════════════════════════════════════════

export async function getNextCounterValue(
    schoolId: string,
    counterType: CounterType,
    periodKey: number,
    prefixSnapshot?: string | null,
): Promise<number> {
    const counter = await prisma.schoolCounter.upsert({
        where: {
            schoolId_counterType_year: {
                schoolId,
                counterType,
                year: periodKey,
            },
        },
        create: {
            schoolId,
            counterType,
            year: periodKey,
            lastValue: 1,
            prefix: prefixSnapshot ?? null,
        },
        update: {
            lastValue: { increment: 1 },
        },
        select: { lastValue: true },
    });

    return counter.lastValue;
}

// ════════════════════════════════════════════════════════════
// STUDENT ID GENERATOR
// ════════════════════════════════════════════════════════════

interface GenerateStudentIdParams {
    format: StudentIdFormat;
    prefix?: string | null;
    eiin?: string | null;
    seq: number;
    year: number;
}

export function generateStudentId({
    format,
    prefix,
    eiin,
    seq,
    year,
}: GenerateStudentIdParams): string {
    const padded = String(seq).padStart(3, "0");
    const shortYear = String(year).slice(-2);

    switch (format) {
        case StudentIdFormat.YEAR_SEQ:
            return `${year}-${padded}`; // 2025-001

        case StudentIdFormat.SHORT_YEAR_SEQ:
            return `${shortYear}-${padded}`; // 25-001

        case StudentIdFormat.EIIN_YEAR_SEQ:
            return `${eiin ?? "EIIN"}-${year}-${padded}`; // 101-2025-001

        case StudentIdFormat.PREFIX_YEAR_SEQ:
            return `${prefix ?? "STU"}-${year}-${padded}`; // SCH-2025-001

        case StudentIdFormat.PREFIX_SEQ:
            return `${prefix ?? "STU"}-${padded}`; // SCH-001

        case StudentIdFormat.SEQ_ONLY:
            return padded; // 001

        case StudentIdFormat.CUSTOM:
            // Defensive only — generateNextStudentId() should intercept
            // this before it ever reaches here. If you're calling this
            // function directly, CUSTOM means "the caller supplies the
            // studentId" — there is nothing for this function to generate.
            throw new Error(
                "CUSTOM format has no generated value — the studentId must be supplied directly by the bulk-import path.",
            );

        default: {
            const _exhaustive: never = format;
            throw new Error(`Unhandled StudentIdFormat: ${format}`);
        }
    }
}

// ════════════════════════════════════════════════════════════
// RECEIPT NUMBER GENERATOR
// ════════════════════════════════════════════════════════════

interface GenerateReceiptNumberParams {
    format: ReceiptNumberFormat;
    prefix?: string | null;
    seq: number;
}

export function generateReceiptNumber({
    format,
    prefix,
    seq,
}: GenerateReceiptNumberParams): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const prefixPart = prefix ? `${prefix}-` : "";

    switch (format) {
        case ReceiptNumberFormat.SEQUENTIAL:
            return `${prefixPart}${String(seq).padStart(6, "0")}`; // 000001

        case ReceiptNumberFormat.YEAR_SEQUENTIAL:
            return `${prefixPart}${year}-${String(seq).padStart(6, "0")}`; // 2025-000001

        case ReceiptNumberFormat.YEAR_MONTH_SEQ:
            return `${prefixPart}${year}-${month}-${String(seq).padStart(4, "0")}`; // 2025-06-0001

        default: {
            const _exhaustive: never = format;
            throw new Error(`Unhandled ReceiptNumberFormat: ${format}`);
        }
    }
}

// ════════════════════════════════════════════════════════════
// HIGH-LEVEL HELPERS — what your services actually call
// ════════════════════════════════════════════════════════════

export async function generateNextStudentId(
    schoolId: string,
    eiin: string | null,
    academicYear: number, // from AcademicYear.year — caller resolves this
): Promise<string> {
    const settings = await getSchoolSettings(schoolId);

    // CUSTOM means this school's IDs come from a bulk-import/legacy
    // migration tool, not auto-generation. The normal enrollment
    // endpoint must not be used for a school configured this way.
    if (settings.studentIdFormat === StudentIdFormat.CUSTOM) {
        throw new AppError("STUDENT_ID_REQUIRES_MANUAL_ENTRY", 400);
    }

    const periodKey = getStudentIdPeriodKey(
        settings.studentIdFormat,
        academicYear,
    );

    const seq = await getNextCounterValue(
        schoolId,
        CounterType.STUDENT_ID,
        periodKey,
        settings.studentIdPrefix,
    );

    return generateStudentId({
        format: settings.studentIdFormat,
        prefix: settings.studentIdPrefix,
        eiin,
        seq,
        year: academicYear,
    });
}

export async function generateNextReceiptNumber(
    schoolId: string,
): Promise<string> {
    const settings = await getSchoolSettings(schoolId);
    const periodKey = getReceiptPeriodKey(settings.receiptNumberFormat);

    const seq = await getNextCounterValue(
        schoolId,
        CounterType.RECEIPT_NUMBER,
        periodKey,
        settings.receiptPrefix,
    );

    return generateReceiptNumber({
        format: settings.receiptNumberFormat,
        prefix: settings.receiptPrefix,
        seq,
    });
}

// ════════════════════════════════════════════════════════════
// ADMISSION APPLICATION NUMBER GENERATOR
// ════════════════════════════════════════════════════════════
// Simple fixed format for now: ADM-{year}-{seq}. Resets every
// calendar year. Not configurable via SchoolSettings — admission
// is a new module, settings can be added later if a school needs it.

export async function generateNextApplicationNo(
    schoolId: string,
): Promise<string> {
    const year = new Date().getFullYear();

    const seq = await getNextCounterValue(
        schoolId,
        CounterType.ADMISSION_NO,
        year,
    );

    return `ADM-${year}-${String(seq).padStart(3, "0")}`;
}

// ════════════════════════════════════════════════════════════
// TRANSFER CERTIFICATE SERIAL NUMBER GENERATOR
// ════════════════════════════════════════════════════════════
// Fixed format TC-{year}-{seq}, resets every calendar year — same
// shape as the admission number, not configurable via SchoolSettings.

export async function generateNextTransferCertSerial(
    schoolId: string,
): Promise<string> {
    const year = new Date().getFullYear();

    const seq = await getNextCounterValue(
        schoolId,
        CounterType.TRANSFER_CERT_NO,
        year,
    );

    return `TC-${year}-${String(seq).padStart(3, "0")}`;
}
