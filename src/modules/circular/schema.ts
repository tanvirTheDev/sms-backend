/** @format */

import { z } from "zod";

const schoolIdParam = z.object({
    schoolId: z.string().cuid(),
});

const idParam = z.object({
    schoolId: z.string().cuid(),
    id: z.string().cuid(),
});

// ─── Create ───────────────────────────────────────────────────
export const createCircularSchema = z.object({
    params: schoolIdParam,
    body: z.object({
        circularNo: z.string().max(50).optional(),
        title: z.string().min(1).max(255),
        body: z.string().min(1),
        // fileUrl comes from Cloudinary upload — not accepted from body
        isPublished: z
            .string()
            .optional()
            .transform((v) => v === "true"), // multer sends FormData so booleans arrive as strings
    }),
});

// ─── Update ───────────────────────────────────────────────────
export const updateCircularSchema = z.object({
    params: idParam,
    body: z.object({
        circularNo: z.string().max(50).optional(),
        title: z.string().min(1).max(255).optional(),
        body: z.string().min(1).optional(),
        isPublished: z
            .string()
            .optional()
            .transform((v) => (v !== undefined ? v === "true" : undefined)),
    }),
});

// ─── Publish toggle ───────────────────────────────────────────
export const publishCircularSchema = z.object({
    params: idParam,
    body: z.object({
        isPublished: z.boolean(),
    }),
});

// ─── Params only ──────────────────────────────────────────────
export const circularParamsSchema = z.object({
    params: idParam,
});

// ─── List query ───────────────────────────────────────────────
export const listCircularSchema = z.object({
    params: schoolIdParam,
    query: z.object({
        isPublished: z
            .string()
            .optional()
            .transform((v) => {
                if (v === "true") return true;
                if (v === "false") return false;
                return undefined;
            }),
        search: z.string().optional(),
        page: z
            .string()
            .optional()
            .default("1")
            .transform((v) => parseInt(v, 10))
            .pipe(z.number().int().min(1)),

        limit: z
            .string()
            .optional()
            .default("20")
            .transform((v) => parseInt(v, 10))
            .pipe(z.number().int().min(1).max(100)),
    }),
});

export type CreateCircularInput = z.infer<typeof createCircularSchema>["body"];
export type UpdateCircularInput = z.infer<typeof updateCircularSchema>["body"];
export type ListCircularQuery = z.infer<typeof listCircularSchema>["query"];
