/** @format */

import { Decimal } from "@prisma/client/runtime/client";
import { prisma } from "../../lib/prisma";
import type { UpdateSchoolSettingsInput, ResetCounterInput } from "./schema";
import type { SchoolSettingsResponse, SchoolCounterResponse } from "./types";
import { CounterType } from "../../generated/prisma/enums";

// ─── Helpers ───────────────────────────────────────────────────

function formatSettings(s: any): SchoolSettingsResponse {
    return {
        ...s,
        libraryFinePerDay:
            s.libraryFinePerDay instanceof Decimal
                ? s.libraryFinePerDay.toNumber()
                : Number(s.libraryFinePerDay),
        lateFeeAmount:
            s.lateFeeAmount != null
                ? s.lateFeeAmount instanceof Decimal
                    ? s.lateFeeAmount.toNumber()
                    : Number(s.lateFeeAmount)
                : null,
    };
}

// ─── Get (or auto-create with defaults) ────────────────────────

export async function getSchoolSettings(
    schoolId: string,
): Promise<SchoolSettingsResponse> {
    const school = await prisma.school.findUnique({ where: { id: schoolId } });
    if (!school) throw "SCHOOL_NOT_FOUND";

    // Upsert — first call for a new school auto-seeds defaults
    const settings = await prisma.schoolSettings.upsert({
        where: { schoolId },
        create: { schoolId },
        update: {},
    });

    return formatSettings(settings);
}

// ─── Update ────────────────────────────────────────────────────

export async function updateSchoolSettings(
    schoolId: string,
    data: UpdateSchoolSettingsInput,
): Promise<SchoolSettingsResponse> {
    const school = await prisma.school.findUnique({ where: { id: schoolId } });
    if (!school) throw "SCHOOL_NOT_FOUND";

    // Business rule: lateFeeAmount required when lateFeeEnabled = true
    if (data.lateFeeEnabled === true && data.lateFeeAmount == null) {
        const existing = await prisma.schoolSettings.findUnique({
            where: { schoolId },
        });
        if (!existing?.lateFeeAmount && data.lateFeeAmount == null) {
            throw "LATE_FEE_AMOUNT_REQUIRED";
        }
    }

    const settings = await prisma.schoolSettings.upsert({
        where: { schoolId },
        create: { schoolId, ...data },
        update: data,
    });

    return formatSettings(settings);
}

// ─── Counters ──────────────────────────────────────────────────

export async function getSchoolCounters(
    schoolId: string,
): Promise<SchoolCounterResponse[]> {
    const school = await prisma.school.findUnique({ where: { id: schoolId } });
    if (!school) throw "SCHOOL_NOT_FOUND";

    return prisma.schoolCounter.findMany({ where: { schoolId } });
}

export async function resetCounter(
    schoolId: string,
    data: ResetCounterInput,
): Promise<SchoolCounterResponse> {
    const school = await prisma.school.findUnique({ where: { id: schoolId } });
    if (!school) throw "SCHOOL_NOT_FOUND";

    const currentYear = new Date().getFullYear();

    const counter = await prisma.schoolCounter.upsert({
        where: {
            schoolId_counterType_year: {
                schoolId,
                counterType: data.counterType,
                year: currentYear,
            },
        },
        create: {
            schoolId,
            counterType: data.counterType,
            lastValue: data.resetToValue,
            year: currentYear,
        },
        update: {
            lastValue: data.resetToValue,
        },
    });

    return counter;
}

// ─── Internal helper used by other services ────────────────────
// e.g. fee.service calls this to get next receipt number

export async function getNextCounterValue(
    schoolId: string,
    counterType: CounterType,
): Promise<number> {
    const currentYear = new Date().getFullYear();

    const counter = await prisma.schoolCounter.upsert({
        where: {
            schoolId_counterType_year: {
                schoolId,
                counterType,
                year: currentYear,
            },
        },
        create: {
            schoolId,
            counterType,
            lastValue: 1,
            year: currentYear,
        },
        update: {
            lastValue: { increment: 1 },
        },
    });

    return counter.lastValue;
}
