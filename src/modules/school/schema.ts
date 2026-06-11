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
// SCHOOL
// ══════════════════════════════════════════════════════════════

export const listSchoolsSchema = z.object({
    query: paginationQuery.extend({
        isActive: z
            .enum(["true", "false"])
            .transform((v) => v === "true")
            .optional(),
    }),
});

export const getSchoolSchema = z.object({
    params: z.object({
        id: z.string().cuid("Invalid school ID"),
    }),
});

export const createSchoolSchema = z.object({
    body: z.object({
        name: z.string().trim().min(2, "Name must be at least 2 characters"),
        nameBn: z.string().trim().optional(),
        slug: z
            .string()
            .trim()
            .min(2)
            .regex(
                /^[a-z0-9-]+$/,
                "Slug must be lowercase letters, numbers and hyphens only",
            ),
        eiin: z.string().trim().optional(),
        banbisCode: z.string().trim().optional(),
        recognitionNo: z.string().trim().optional(),

        boardAffiliation: z.nativeEnum(BoardAffiliation).optional(),
        phone: z
            .string()
            .trim()
            .regex(/^01[3-9]\d{8}$/, "Enter a valid Bangladeshi phone number"),
        email: z.string().trim().email("Invalid email").optional(),
        address: z.string().trim().min(5, "Address is too short"),
        division: z.string().trim().min(1, "Division is required"),
        district: z.string().trim().min(1, "District is required"),
        upazila: z.string().trim().min(1, "Upazila is required"),
        unionParishad: z.string().trim().optional(),
        ward: z.string().trim().optional(),
        postCode: z
            .string()
            .trim()
            .regex(/^\d{4}$/, "Post code must be 4 digits")
            .optional(),
        managementType: z.nativeEnum(ManagementType).default("NON_MPO"),
        institutionType: z.nativeEnum(InstitutionType).default("SCHOOL"),
        level: z.nativeEnum(InstitutionLevel).default("SECONDARY"),
        medium: z.nativeEnum(MediumOfInstruction).default("BANGLA"),
        gender: z.nativeEnum(InstitutionGender).default("CO_ED"),
        locationType: z.nativeEnum(LocationType).default("RURAL"),
        establishedYear: z
            .number()
            .int()
            .min(1800)
            .max(new Date().getFullYear())
            .optional(),
    }),
});

export const updateSchoolSchema = z.object({
    params: z.object({
        id: z.string().cuid("Invalid school ID"),
    }),
    body: createSchoolSchema.shape.body.partial(),
});

export const schoolIdParamSchema = z.object({
    params: z.object({
        schoolId: z.string().cuid("Invalid school ID"),
    }),
});

// ─── Types ─────────────────────────────────────────────────────

export type ListSchoolsQuery = z.infer<typeof listSchoolsSchema>["query"];
export type CreateSchoolBody = z.infer<typeof createSchoolSchema>["body"];
export type UpdateSchoolBody = z.infer<typeof updateSchoolSchema>["body"];
