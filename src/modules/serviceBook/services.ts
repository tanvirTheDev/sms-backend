/** @format */
import { prisma } from "../../lib/prisma";
import uploadToCloudinary from "../../utils/uploadToCloudinary";

import {
    CreateServiceBookEntryInput,
    UpdateServiceBookEntryInput,
} from "./types";

// ══════════════════════════════════════════════════════════════
// SERVICE BOOK SERVICE
// ══════════════════════════════════════════════════════════════

export const serviceBookService = {
    async list(schoolId: string, staffId: string) {
        const staff = await prisma.staff.findFirst({
            where: { id: staffId, schoolId },
        });
        if (!staff) throw new Error("STAFF_NOT_FOUND");

        return prisma.serviceBookEntry.findMany({
            where: { staffId },
            orderBy: { date: "desc" },
        });
    },

    async create(
        schoolId: string,
        staffId: string,
        input: CreateServiceBookEntryInput,
        file?: Express.Multer.File,
    ) {
        const staff = await prisma.staff.findFirst({
            where: { id: staffId, schoolId },
        });
        if (!staff) throw new Error("STAFF_NOT_FOUND");

        let attachment: string | undefined;
        if (file) {
            const { url } = await uploadToCloudinary(
                file.buffer,
                file.originalname,
                `staff/${staffId}/service-book`,
            );
            attachment = url;
        }

        return prisma.serviceBookEntry.create({
            data: { staffId, ...input, attachment },
        });
    },

    async update(
        schoolId: string,
        staffId: string,
        entryId: string,
        input: UpdateServiceBookEntryInput,
        file?: Express.Multer.File,
    ) {
        const staff = await prisma.staff.findFirst({
            where: { id: staffId, schoolId },
        });
        if (!staff) throw new Error("STAFF_NOT_FOUND");

        const entry = await prisma.serviceBookEntry.findFirst({
            where: { id: entryId, staffId },
        });
        if (!entry) throw new Error("SERVICE_BOOK_ENTRY_NOT_FOUND");

        const { removeAttachment, ...rest } = input;

        let attachment: string | null | undefined;
        if (file) {
            // A new file always wins over removeAttachment, even if
            // both were somehow sent on the same request.
            const { url } = await uploadToCloudinary(
                file.buffer,
                file.originalname,
                `staff/${staffId}/service-book`,
            );
            attachment = url;
        } else if (removeAttachment) {
            attachment = null;
        }
        // else: attachment left untouched (undefined => not in the
        // Prisma update payload at all)

        return prisma.serviceBookEntry.update({
            where: { id: entryId },
            data: {
                ...rest,
                ...(attachment !== undefined ? { attachment } : {}),
            },
        });
    },

    async delete(schoolId: string, staffId: string, entryId: string) {
        const staff = await prisma.staff.findFirst({
            where: { id: staffId, schoolId },
        });
        if (!staff) throw new Error("STAFF_NOT_FOUND");

        const entry = await prisma.serviceBookEntry.findFirst({
            where: { id: entryId, staffId },
        });
        if (!entry) throw new Error("SERVICE_BOOK_ENTRY_NOT_FOUND");

        await prisma.serviceBookEntry.delete({ where: { id: entryId } });
    },
};
