/** @format */

import { z } from "zod";
import { Wing, Shift } from "../../generated/prisma/enums";

// ─── Helpers ────────────────────────────────────────────────────

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const timeField = z
    .string()
    .regex(timeRegex, "Must be HH:MM format (e.g. 08:00)");

// ─── Raw shape — NO refinements attached ────────────────────────
// Keep this as a plain z.object() so .partial() can be called on it.

const wingBodyShape = z.object({
    wing: z.nativeEnum(Wing),
    campusId: z.string().cuid("Invalid campus ID").optional(),
    shift: z.nativeEnum(Shift).optional(),
    startTime: timeField.optional(),
    endTime: timeField.optional(),
    isActive: z.boolean().optional().default(true),
});

// ─── Shared refinements ─────────────────────────────────────────
// Defined as functions so they can be reused on both create and update.

function refineTimeOrder(
    data: { startTime?: string; endTime?: string },
    ctx: z.RefinementCtx,
) {
    if (data.startTime && data.endTime && data.startTime >= data.endTime) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "endTime must be after startTime",
            path: ["endTime"],
        });
    }
}

function refineTimePair(
    data: { startTime?: string; endTime?: string },
    ctx: z.RefinementCtx,
) {
    const hasStart = Boolean(data.startTime);
    const hasEnd = Boolean(data.endTime);
    if (hasStart !== hasEnd) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message:
                "startTime and endTime must both be provided or both omitted",
            path: [hasStart ? "endTime" : "startTime"],
        });
    }
}

// ══════════════════════════════════════════════════════════════
// SCHEMAS
// ══════════════════════════════════════════════════════════════

export const createWingSchema = z.object({
    params: z.object({
        schoolId: z.string().cuid("Invalid school ID"),
    }),
    // .partial() is NOT used here, so refinements are safe to attach
    body: wingBodyShape
        .superRefine(refineTimePair)
        .superRefine(refineTimeOrder),
});

export const updateWingSchema = z.object({
    params: z.object({
        schoolId: z.string().cuid("Invalid school ID"),
        id: z.string().cuid("Invalid wing ID"),
    }),
    // .partial() on the raw shape FIRST, then refinements
    body: wingBodyShape
        .partial()
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field must be provided",
        })
        .superRefine(refineTimePair)
        .superRefine(refineTimeOrder),
});

// ─── Types ──────────────────────────────────────────────────────

export type CreateWingBody = z.infer<typeof createWingSchema>["body"];
export type UpdateWingBody = z.infer<typeof updateWingSchema>["body"];
