/** @format */

import { createHmac, timingSafeEqual } from "crypto";

// QR payload format: SMS1:<studentId>:<qrVersion>:<hmac_sha256_hex(studentId:qrVersion)>
// The signature makes printed codes unforgeable without QR_SIGNING_SECRET.
// Bumping a card's qrVersion (regeneration) invalidates older printed codes.

const QR_PREFIX = "SMS1";

function getSecret(): string {
    const secret = process.env.QR_SIGNING_SECRET;
    if (!secret || secret.length < 16) {
        throw new Error(
            "QR_SIGNING_SECRET missing or too short (min 16 chars) — set it in .env",
        );
    }
    return secret;
}

export function signQrToken(studentId: string, version: number): string {
    const data = `${studentId}:${version}`;
    const sig = createHmac("sha256", getSecret()).update(data).digest("hex");
    return `${QR_PREFIX}:${studentId}:${version}:${sig}`;
}

export function verifyQrToken(
    payload: string,
): { studentId: string; version: number } | null {
    const parts = payload.trim().split(":");
    if (parts.length !== 4 || parts[0] !== QR_PREFIX) return null;

    const [, studentId, versionStr, sig] = parts;
    const version = Number(versionStr);
    if (!Number.isInteger(version) || version < 1) return null;
    if (!studentId || !/^[a-f0-9]+$/i.test(sig)) return null;

    const expected = createHmac("sha256", getSecret())
        .update(`${studentId}:${version}`)
        .digest("hex");

    const sigBuf = Buffer.from(sig.toLowerCase(), "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    if (sigBuf.length !== expBuf.length) return null;
    if (!timingSafeEqual(sigBuf, expBuf)) return null;

    return { studentId, version };
}
