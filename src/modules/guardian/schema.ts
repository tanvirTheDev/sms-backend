/** @format */

import { z } from "zod";

// ─── Enums ──────────────────────────────────────────────────────

export const GuardianRelationEnum = z.enum([
    "FATHER",
    "MOTHER",
    "GRANDFATHER",
    "GRANDMOTHER",
    "UNCLE",
    "AUNT",
    "ELDER_SIBLING",
    "LOCAL_GUARDIAN",
    "OTHER",
]);

// ─── Shared Params ──────────────────────────────────────────────

/**
 * Base params shared by all guardian routes.
 * schoolId + studentId are always required.
 */
const studentParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
    studentId: z.string().cuid("Invalid studentId"),
});

const guardianIdParams = studentParams.extend({
    id: z.string().cuid("Invalid guardian id"),
});

// ─── Body ───────────────────────────────────────────────────────

/**
 * BD admission forms require the following guardian fields.
 * `monthlyIncome` and `education` are often mandatory on official
 * school admission forms; kept optional here but validated when present.
 */
export const guardianBodySchema = z.object({
    relation: GuardianRelationEnum,

    name: z
        .string({ message: "Guardian name is required" })
        .min(2, "Name must be at least 2 characters")
        .max(100, "Name too long"),

    nameBn: z.string().max(100, "Bengali name too long").optional(),

    nid: z
        .string()
        .regex(/^\d{10}$|^\d{13}$|^\d{17}$/, "NID must be 10, 13, or 17 digits")
        .optional(),

    phone: z
        .string({ message: "Phone number is required" })
        .regex(
            /^(?:\+880|880|0)?1[3-9]\d{8}$/,
            "Invalid Bangladeshi phone number",
        ),

    occupation: z.string().max(100, "Occupation too long").optional(),

    monthlyIncome: z
        .number()
        .int("Monthly income must be a whole number")
        .min(0, "Monthly income cannot be negative")
        .optional(),

    education: z.string().max(100, "Education field too long").optional(),

    isEmergency: z.boolean().default(false),
});

export type GuardianBody = z.infer<typeof guardianBodySchema>;

// ─── Schemas ────────────────────────────────────────────────────

export const listGuardiansSchema = z.object({
    params: studentParams,
});

export const getGuardianSchema = z.object({
    params: guardianIdParams,
});

export const createGuardianSchema = z.object({
    params: studentParams,
    body: guardianBodySchema,
});

export const updateGuardianSchema = z.object({
    params: guardianIdParams,
    body: guardianBodySchema
        .partial()
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field must be provided for update",
        }),
});

export const deleteGuardianSchema = z.object({
    params: guardianIdParams,
});
