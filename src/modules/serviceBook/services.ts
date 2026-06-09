/** @format */
import { prisma } from "../../lib/prisma";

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
    ) {
        const staff = await prisma.staff.findFirst({
            where: { id: staffId, schoolId },
        });
        if (!staff) throw new Error("STAFF_NOT_FOUND");

        return prisma.serviceBookEntry.create({
            data: { staffId, ...input },
        });
    },

    async update(
        schoolId: string,
        staffId: string,
        entryId: string,
        input: UpdateServiceBookEntryInput,
    ) {
        const staff = await prisma.staff.findFirst({
            where: { id: staffId, schoolId },
        });
        if (!staff) throw new Error("STAFF_NOT_FOUND");

        const entry = await prisma.serviceBookEntry.findFirst({
            where: { id: entryId, staffId },
        });
        if (!entry) throw new Error("SERVICE_BOOK_ENTRY_NOT_FOUND");

        return prisma.serviceBookEntry.update({
            where: { id: entryId },
            data: input,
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
