/** @format */

import { z } from "zod";

// ─── Reusable BD Phone Validator ─────────────────────────────────

const bdPhone = z
    .string()
    .regex(
        /^01[3-9]\d{8}$/,
        "Must be a valid BD mobile number (e.g. 01711000000)",
    );

// ─── Common Params ───────────────────────────────────────────────

const schoolIdParams = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
});

const resourceParams = schoolIdParams.extend({
    id: z.string().cuid("Invalid id"),
});

// ─── Query Coercers ──────────────────────────────────────────────

const pageQuery = z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : 1))
    .pipe(z.number().int().min(1));

const limitQuery = z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : 20))
    .pipe(z.number().int().min(1).max(100));

const boolQuery = z
    .string()
    .optional()
    .transform((v) => {
        if (v === "true") return true;
        if (v === "false") return false;
        return undefined;
    })
    .pipe(z.boolean().optional());

// ══════════════════════════════════════════════════════════════
// VEHICLE SCHEMAS
// ══════════════════════════════════════════════════════════════

export const listVehiclesSchema = z.object({
    params: schoolIdParams,
    query: z
        .object({
            page: pageQuery,
            limit: limitQuery,
            isActive: boolQuery,
            search: z.string().optional(),
        })
        .optional(),
});

export const getVehicleSchema = z.object({
    params: resourceParams,
});

// Raw shape — no refinements, so .partial() is safe later
const vehicleBodyShape = z.object({
    registrationNo: z
        .string()
        .min(2, "registrationNo must be at least 2 characters")
        .max(30, "registrationNo must be at most 30 characters")
        .trim(),
    type: z.string().min(2, "type is required").max(50).trim(),
    capacity: z
        .number({ message: "capacity must be a number" })
        .int()
        .min(1, "capacity must be at least 1")
        .max(200, "capacity is too large"),
    driverName: z.string().min(2, "driverName is required").max(100).trim(),
    driverPhone: bdPhone,
    helperName: z.string().max(100).trim().optional(),
    helperPhone: bdPhone.optional(),
});

export const createVehicleSchema = z.object({
    params: schoolIdParams,
    body: vehicleBodyShape,
});

export const updateVehicleSchema = z.object({
    params: resourceParams,
    body: vehicleBodyShape
        .extend({ isActive: z.boolean().optional() })
        .partial()
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field must be provided",
        }),
});

export const deactivateVehicleSchema = z.object({
    params: resourceParams,
});

// ══════════════════════════════════════════════════════════════
// TRANSPORT ROUTE SCHEMAS
// ══════════════════════════════════════════════════════════════

export const listTransportRoutesSchema = z.object({
    params: schoolIdParams,
    query: z
        .object({
            page: pageQuery,
            limit: limitQuery,
            vehicleId: z.string().cuid("Invalid vehicleId").optional(),
            isActive: boolQuery,
            search: z.string().optional(),
        })
        .optional(),
});

export const getTransportRouteSchema = z.object({
    params: resourceParams,
});

// Raw shape — no refinements, so .partial() is safe later
const transportRouteBodyShape = z.object({
    vehicleId: z.string().cuid("Invalid vehicleId"),
    name: z
        .string()
        .min(2, "name must be at least 2 characters")
        .max(100)
        .trim(),
    stops: z
        .array(z.string().min(1, "Stop name cannot be empty").max(100).trim())
        .min(1, "At least one stop is required")
        .max(50, "Too many stops"),
    fare: z
        .number({ message: "fare must be a number" })
        .positive("fare must be greater than zero")
        .max(99999.99, "fare is too large"),
    isActive: z.boolean().optional().default(true),
});

export const createTransportRouteSchema = z.object({
    params: schoolIdParams,
    body: transportRouteBodyShape,
});

export const updateTransportRouteSchema = z.object({
    params: resourceParams,
    body: transportRouteBodyShape
        .partial()
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field must be provided",
        }),
});

export const deleteTransportRouteSchema = z.object({
    params: resourceParams,
});

// ══════════════════════════════════════════════════════════════
// TRANSPORT ASSIGNMENT SCHEMAS
// ══════════════════════════════════════════════════════════════

export const listTransportAssignmentsSchema = z.object({
    params: schoolIdParams,
    query: z
        .object({
            page: pageQuery,
            limit: limitQuery,
            routeId: z.string().cuid("Invalid routeId").optional(),
            academicYearId: z
                .string()
                .cuid("Invalid academicYearId")
                .optional(),
            studentId: z.string().cuid("Invalid studentId").optional(),
        })
        .optional(),
});

export const createTransportAssignmentSchema = z.object({
    params: schoolIdParams,
    body: z.object({
        studentId: z.string().cuid("Invalid studentId"),
        routeId: z.string().cuid("Invalid routeId"),
        academicYearId: z.string().cuid("Invalid academicYearId"),
        stopName: z.string().min(1, "stopName is required").max(100).trim(),
    }),
});

export const deleteTransportAssignmentSchema = z.object({
    params: resourceParams,
});
