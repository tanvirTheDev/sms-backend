/** @format */
import { Prisma } from "../../generated/prisma/client";
import { prisma } from "../../lib/prisma";

import {
    CreateSalaryRecordInput,
    UpdateSalaryRecordInput,
    ListSalaryQuery,
} from "./types";

// ─── Shared staff select ─────────────────────────────────────────

// ══════════════════════════════════════════════════════════════
// SALARY SERVICE
// ══════════════════════════════════════════════════════════════

export const salaryService = {
    async list(schoolId: string, query: ListSalaryQuery) {
        const { staffId, month, year, isPaid } = query;

        const where: Prisma.SalaryRecordWhereInput = {
            staff: { schoolId },
        };

        if (staffId) where.staffId = staffId;
        if (month !== undefined) where.month = month;
        if (year !== undefined) where.year = year;
        if (isPaid !== undefined) where.isPaid = isPaid;

        return prisma.salaryRecord.findMany({
            where,
            select: {
                id: true,
                staffId: true,
                month: true,
                year: true,
                isMPOEligible: true,
                mpoAmount: true,
                schoolAmount: true,
                bonus: true,
                deduction: true,
                netAmount: true,
                isPaid: true,
                paidAt: true,
                paymentMethod: true,
                note: true,
            },
            orderBy: [{ year: "desc" }, { month: "desc" }],
        });
    },

    async create(schoolId: string, input: CreateSalaryRecordInput) {
        // Verify staff belongs to school
        const staff = await prisma.staff.findFirst({
            where: { id: input.staffId, schoolId },
        });
        if (!staff) throw new Error("STAFF_NOT_FOUND");

        // Verify academic year
        const academicYear = await prisma.academicYear.findFirst({
            where: { id: input.academicYearId, schoolId },
        });
        if (!academicYear) throw new Error("ACADEMIC_YEAR_NOT_FOUND");

        const existing = await prisma.salaryRecord.findUnique({
            where: {
                staffId_month_year: {
                    staffId: input.staffId,
                    month: input.month,
                    year: input.year,
                },
            },
        });
        if (existing) throw new Error("SALARY_RECORD_CONFLICT");

        return prisma.salaryRecord.create({
            data: {
                ...input,
                mpoAmount: input.mpoAmount ?? 0,
                schoolAmount: input.schoolAmount ?? 0,
                bonus: input.bonus ?? 0,
                deduction: input.deduction ?? 0,
                isPaid: input.isPaid ?? false,
                paidAt: input.isPaid ? new Date() : undefined,
            },
        });
    },

    async update(schoolId: string, id: string, input: UpdateSalaryRecordInput) {
        const record = await prisma.salaryRecord.findFirst({
            where: { id, staff: { schoolId } },
        });
        if (!record) throw new Error("SALARY_RECORD_NOT_FOUND");

        const data: Prisma.SalaryRecordUpdateInput = { ...input };

        // If marking as paid now and paidAt not set, stamp it
        if (input.isPaid && !record.isPaid) {
            data.paidAt = new Date();
        }

        return prisma.salaryRecord.update({ where: { id }, data });
    },

    async getSalarySlip(schoolId: string, id: string) {
        const record = await prisma.salaryRecord.findFirst({
            where: { id, staff: { schoolId } },
            include: {
                staff: {
                    select: {
                        id: true,
                        name: true,
                        nameBn: true,
                        designation: true,
                        employeeId: true,
                        mpoStatus: true,
                        mpoIndex: true,
                        phone: true,
                    },
                },
                academicYear: { select: { id: true, name: true, year: true } },
            },
        });

        if (!record) throw new Error("SALARY_RECORD_NOT_FOUND");

        // In production this would generate a PDF; return structured data for now
        return {
            record,
            slipGeneratedAt: new Date(),
        };
    },
};
