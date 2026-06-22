/** @format */

import { z } from "zod";
import { ServiceBookEntryType } from "../../generated/prisma/enums";
const ServiceBookEntryTypeSchema = z.nativeEnum(ServiceBookEntryType);
// ─── Common Path Params ──────────────────────────────────────────

const schoolIdParams = z.object({ schoolId: z.string().cuid() });
const staffPathParams = schoolIdParams.extend({ staffId: z.string().cuid() });
const staffEntryParams = staffPathParams.extend({ id: z.string().cuid() });

// ─── Date coercion helper ────────────────────────────────────────
// multipart/form-data fields always arrive as strings (no native
// Date type over the wire), so this must accept a string in both
// the JSON and multipart cases — z.coerce.date() handles both.

const dateString = z.coerce.date({
    error: "Must be a valid date",
});

// ─── multipart boolean coercion ──────────────────────────────────
// Same pattern as the school module's isActive query param — a
// multipart text field sends "true"/"false" as a literal string,
// never a real boolean.

const booleanString = z.enum(["true", "false"]).transform((v) => v === "true");

// ══════════════════════════════════════════════════════════════
// SERVICE BOOK
// ══════════════════════════════════════════════════════════════

export const listServiceBookSchema = z.object({
    params: staffPathParams,
});

// `attachment` intentionally excluded — it's resolved server-side
// from req.file by dynamicUpload + uploadToCloudinary, never taken
// as a raw URL from the client.
const serviceBookBaseBody = z.object({
    type: ServiceBookEntryTypeSchema,
    date: dateString,
    description: z.string().min(3).max(1000),
    orderRef: z.string().max(100).optional(),
});

export const createServiceBookEntrySchema = z.object({
    params: staffPathParams,
    body: serviceBookBaseBody,
});

export const updateServiceBookEntrySchema = z.object({
    params: staffEntryParams,
    body: serviceBookBaseBody
        .partial()
        .extend({
            // Lets the caller explicitly clear an existing attachment
            // without uploading a replacement. Ignored if a new file
            // is also present on the same request (new file wins).
            removeAttachment: booleanString.optional(),
        })
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field must be provided",
        }),
});

export const deleteServiceBookEntrySchema = z.object({
    params: staffEntryParams,
});
