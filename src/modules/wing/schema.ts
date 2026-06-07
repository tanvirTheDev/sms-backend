/** @format */

import { z } from "zod";
import {
    Wing,
    Shift,
    ManagementType,
    InstitutionType,
    InstitutionLevel,
    MediumOfInstruction,
    InstitutionGender,
    BoardAffiliation,
    LocationType,
} from "../../generated/prisma/enums";

// ─── Reusable ──────────────────────────────────────────────────

const paginationQuery = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    search: z.string().trim().optional(),
});

// ══════════════════════════════════════════════════════════════
// WING
// ══════════════════════════════════════════════════════════════

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const createWingSchema = z.object({
    params: z.object({
        schoolId: z.string().cuid("Invalid school ID"),
    }),
    body: z
        .object({
            wing: z.nativeEnum(Wing),
            campusId: z.string().cuid("Invalid campus ID").optional(),
            shift: z.nativeEnum(Shift).optional(),
            startTime: z
                .string()
                .regex(timeRegex, "startTime must be HH:MM format")
                .optional(),
            endTime: z
                .string()
                .regex(timeRegex, "endTime must be HH:MM format")
                .optional(),
            isActive: z.boolean().optional().default(true),
        })
        .refine(
            (data) => {
                if (data.startTime && data.endTime) {
                    return data.startTime < data.endTime;
                }
                return true;
            },
            { message: "endTime must be after startTime", path: ["endTime"] },
        ),
});

export const updateWingSchema = z.object({
    params: z.object({
        schoolId: z.string().cuid("Invalid school ID"),
        id: z.string().cuid("Invalid wing ID"),
    }),
    body: createWingSchema.shape.body.partial(),
});

// ─── Types ─────────────────────────────────────────────────────

export type CreateWingBody = z.infer<typeof createWingSchema>["body"];
export type UpdateWingBody = z.infer<typeof updateWingSchema>["body"];
