/** @format */

import { Decimal } from "@prisma/client/runtime/client";
import { prisma } from "../../lib/prisma";
import type {
    UpdateSystemSettingsInput,
    ToggleMaintenanceInput,
} from "./schema";
import type { SystemSettingsResponse } from "./types";

// ─── Helpers ───────────────────────────────────────────────────

function formatSystemSettings(s: any): SystemSettingsResponse {
    return {
        ...s,
        basicPlanMonthlyPrice:
            s.basicPlanMonthlyPrice instanceof Decimal
                ? s.basicPlanMonthlyPrice.toNumber()
                : Number(s.basicPlanMonthlyPrice),
        standardPlanMonthlyPrice:
            s.standardPlanMonthlyPrice instanceof Decimal
                ? s.standardPlanMonthlyPrice.toNumber()
                : Number(s.standardPlanMonthlyPrice),
        premiumPlanMonthlyPrice:
            s.premiumPlanMonthlyPrice instanceof Decimal
                ? s.premiumPlanMonthlyPrice.toNumber()
                : Number(s.premiumPlanMonthlyPrice),
    };
}

const SINGLETON_ID = "SYSTEM";

// ─── Get (auto-seed on first call) ─────────────────────────────

export async function getSystemSettings(): Promise<SystemSettingsResponse> {
    const settings = await prisma.systemSettings.upsert({
        where: { id: SINGLETON_ID },
        create: { id: SINGLETON_ID },
        update: {},
    });

    return formatSystemSettings(settings);
}

// ─── Update ────────────────────────────────────────────────────

export async function updateSystemSettings(
    data: UpdateSystemSettingsInput,
): Promise<SystemSettingsResponse> {
    // If enabling maintenance mode, message is recommended (warn, not block)
    const settings = await prisma.systemSettings.upsert({
        where: { id: SINGLETON_ID },
        create: { id: SINGLETON_ID, ...data },
        update: data,
    });

    return formatSystemSettings(settings);
}

// ─── Toggle maintenance (dedicated endpoint for clarity) ────────

export async function toggleMaintenance(
    data: ToggleMaintenanceInput,
): Promise<SystemSettingsResponse> {
    const settings = await prisma.systemSettings.upsert({
        where: { id: SINGLETON_ID },
        create: { id: SINGLETON_ID, ...data },
        update: data,
    });

    return formatSystemSettings(settings);
}

// ─── Utility: read current maintenance state ───────────────────
// Used by auth middleware to block logins during maintenance

export async function getMaintenanceState(): Promise<{
    maintenanceMode: boolean;
    maintenanceMessage: string | null;
    maintenanceAllowAdmin: boolean;
}> {
    const settings = await prisma.systemSettings.findUnique({
        where: { id: SINGLETON_ID },
        select: {
            maintenanceMode: true,
            maintenanceMessage: true,
            maintenanceAllowAdmin: true,
        },
    });

    // If no row yet, system is not in maintenance
    return (
        settings ?? {
            maintenanceMode: false,
            maintenanceMessage: null,
            maintenanceAllowAdmin: true,
        }
    );
}

// ─── Utility: read plan pricing ────────────────────────────────
// Used by subscription service when creating a new subscription

export async function getPlanPricing(): Promise<{
    basicPlanMonthlyPrice: number;
    standardPlanMonthlyPrice: number;
    premiumPlanMonthlyPrice: number;
    basicPlanSmsQuota: number;
    standardPlanSmsQuota: number;
    premiumPlanSmsQuota: number;
    trialDays: number;
    trialSmsQuota: number;
}> {
    const settings = await prisma.systemSettings.findUnique({
        where: { id: SINGLETON_ID },
        select: {
            basicPlanMonthlyPrice: true,
            standardPlanMonthlyPrice: true,
            premiumPlanMonthlyPrice: true,
            basicPlanSmsQuota: true,
            standardPlanSmsQuota: true,
            premiumPlanSmsQuota: true,
            trialDays: true,
            trialSmsQuota: true,
        },
    });

    if (!settings) {
        // Return compiled-in defaults if singleton not seeded yet
        return {
            basicPlanMonthlyPrice: 3000,
            standardPlanMonthlyPrice: 6000,
            premiumPlanMonthlyPrice: 12000,
            basicPlanSmsQuota: 500,
            standardPlanSmsQuota: 2000,
            premiumPlanSmsQuota: 5000,
            trialDays: 30,
            trialSmsQuota: 200,
        };
    }

    return {
        basicPlanMonthlyPrice: Number(settings.basicPlanMonthlyPrice),
        standardPlanMonthlyPrice: Number(settings.standardPlanMonthlyPrice),
        premiumPlanMonthlyPrice: Number(settings.premiumPlanMonthlyPrice),
        basicPlanSmsQuota: settings.basicPlanSmsQuota,
        standardPlanSmsQuota: settings.standardPlanSmsQuota,
        premiumPlanSmsQuota: settings.premiumPlanSmsQuota,
        trialDays: settings.trialDays,
        trialSmsQuota: settings.trialSmsQuota,
    };
}
