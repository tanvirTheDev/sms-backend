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
// CAMPUS
// ══════════════════════════════════════════════════════════════

export const createCampusSchema = z.object({
    params: z.object({
        schoolId: z.string().cuid("Invalid school ID"),
    }),
    body: z.object({
        name: z
            .string()
            .trim()
            .min(2, "Campus name must be at least 2 characters"),
        address: z.string().trim().min(5, "Address is too short"),
        phone: z
            .string()
            .trim()
            .regex(/^01[3-9]\d{8}$/, "Enter a valid Bangladeshi phone number")
            .optional(),
        isMain: z.boolean().optional().default(false),
    }),
});

export const updateCampusSchema = z.object({
    params: z.object({
        schoolId: z.string().cuid("Invalid school ID"),
        id: z.string().cuid("Invalid campus ID"),
    }),
    body: createCampusSchema.shape.body.partial(),
});

export const deleteCampusSchema = z.object({
    params: z.object({
        schoolId: z.string().cuid("Invalid school ID"),
        id: z.string().cuid("Invalid campus ID"),
    }),
});

// ─── Types ─────────────────────────────────────────────────────

export type CreateCampusBody = z.infer<typeof createCampusSchema>["body"];
export type UpdateCampusBody = z.infer<typeof updateCampusSchema>["body"];
