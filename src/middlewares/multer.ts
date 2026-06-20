/** @format */

import multer, { FileFilterCallback } from "multer";
import { Request } from "express";
import { prisma } from "../lib/prisma";

// ============================================================
// SETTINGS CACHE (same pattern as maintenance-mode cache)
// ============================================================
// maxUploadSizeMb / allowedFileTypes live in SystemSettings so a
// super-admin can tune them without a deploy. Cached for 60s to
// avoid a DB hit on every upload request.

interface UploadSettings {
    maxUploadSizeMb: number;
    allowedFileTypes: string[]; // extensions, e.g. ["jpg", "jpeg", "png", "pdf", "docx"]
}

const DEFAULT_UPLOAD_SETTINGS: UploadSettings = {
    maxUploadSizeMb: 5,
    allowedFileTypes: ["jpg", "jpeg", "png", "pdf", "docx"],
};

const SETTINGS_CACHE_TTL_MS = 60 * 1000;

let settingsCache: UploadSettings | null = null;
let settingsCacheExpiresAt = 0;

async function getUploadSettings(): Promise<UploadSettings> {
    const now = Date.now();
    if (settingsCache && now < settingsCacheExpiresAt) {
        return settingsCache;
    }

    try {
        const settings = await prisma.systemSettings.findUnique({
            where: { id: "SYSTEM" },
            select: { maxUploadSizeMb: true, allowedFileTypes: true },
        });

        settingsCache = {
            maxUploadSizeMb:
                settings?.maxUploadSizeMb ??
                DEFAULT_UPLOAD_SETTINGS.maxUploadSizeMb,
            allowedFileTypes:
                settings?.allowedFileTypes &&
                settings.allowedFileTypes.length > 0
                    ? settings.allowedFileTypes
                    : DEFAULT_UPLOAD_SETTINGS.allowedFileTypes,
        };
        settingsCacheExpiresAt = now + SETTINGS_CACHE_TTL_MS;
    } catch (err) {
        console.error("[upload] failed to refresh settings:", err);
        if (!settingsCache) {
            settingsCache = { ...DEFAULT_UPLOAD_SETTINGS };
        }
        // don't extend expiry on failure — retry sooner, not at full 60s
    }

    return settingsCache;
}

// Lets a settings-update endpoint force an immediate refresh right
// after a super-admin changes maxUploadSizeMb / allowedFileTypes,
// instead of waiting up to 60s for the cache to expire naturally.
export function invalidateUploadSettingsCache(): void {
    settingsCacheExpiresAt = 0;
}

// ============================================================
// EXTENSION → MIMETYPE MAP
// allowedFileTypes in the schema stores extensions, not mimetypes,
// so we translate before comparing against file.mimetype. Only
// image types are mapped here — this middleware is image-only by
// its own error message/intent; non-image entries in
// allowedFileTypes (pdf, docx) are simply not reachable through
// this particular uploader.
// ============================================================
const IMAGE_EXTENSION_TO_MIME: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
};

function resolveAllowedImageMimetypes(allowedFileTypes: string[]): string[] {
    const mimetypes = allowedFileTypes
        .map((ext) => IMAGE_EXTENSION_TO_MIME[ext.toLowerCase()])
        .filter((mime): mime is string => Boolean(mime));

    // If the school's allowedFileTypes somehow contains zero image
    // extensions (e.g. admin misconfigured it to only ["pdf", "docx"]),
    // fall back to the original safe image defaults rather than
    // silently blocking ALL image uploads platform-wide.
    return mimetypes.length > 0
        ? mimetypes
        : Object.values(IMAGE_EXTENSION_TO_MIME);
}

// ============================================================
// FILE FILTER - shared across all storage strategies
// ============================================================
function buildFileFilter(allowedMimetypes: string[]) {
    return (
        req: Request,
        file: Express.Multer.File,
        cb: FileFilterCallback,
    ): void => {
        if (allowedMimetypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(
                new Error(
                    `Only ${allowedMimetypes.join(", ")} images are allowed`,
                ),
            );
        }
    };
}

// ============================================================
// DYNAMIC UPLOAD MIDDLEWARE
// Multer's own API requires limits/fileFilter at construction time,
// so we build a fresh multer instance per request from cached
// settings (cheap — no DB hit unless the 60s cache expired) and
// delegate to its .single()/.array()/etc handler.
// ============================================================

type MulterField = "single" | "array" | "fields" | "any" | "none";

interface DynamicUploadOptions {
    method?: MulterField;
    fieldName?: string; // required for "single" / "array"
    maxCount?: number; // used with "array"
}

function dynamicUpload(options: DynamicUploadOptions = {}) {
    const { method = "single", fieldName = "file", maxCount } = options;

    return async (req: Request, res: any, next: any): Promise<void> => {
        const settings = await getUploadSettings();
        const allowedMimetypes = resolveAllowedImageMimetypes(
            settings.allowedFileTypes,
        );

        const upload = multer({
            storage: multer.memoryStorage(),
            fileFilter: buildFileFilter(allowedMimetypes),
            limits: { fileSize: settings.maxUploadSizeMb * 1024 * 1024 },
        });

        let handler;
        switch (method) {
            case "single":
                handler = upload.single(fieldName);
                break;
            case "array":
                handler = upload.array(fieldName, maxCount);
                break;
            case "any":
                handler = upload.any();
                break;
            case "none":
                handler = upload.none();
                break;
            default:
                handler = upload.single(fieldName);
        }

        handler(req, res, (err: unknown) => {
            if (err) {
                next(err);
                return;
            }
            next();
        });
    };
}

export default dynamicUpload;
