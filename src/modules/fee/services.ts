/** @format */
import { PaymentStatus, Prisma } from "../../generated/prisma/browser";
import { prisma } from "../../lib/prisma";
import { GetMyFeesInput } from "./schema";
import {
    CreateFeeStructureInput,
    UpdateFeeStructureInput,
    ListFeeStructuresQuery,
    CreateFeeCollectionInput,
    UpdateFeeCollectionInput,
    ListFeeCollectionsQuery,
    DueReportQuery,
    FeeSummaryQuery,
} from "./types";

// ─── Receipt number generator ────────────────────────────────────

function generateReceiptNo(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `RCP-${timestamp}-${random}`;
}

// ─── Shared selects ──────────────────────────────────────────────

const feeStructureSelect = {
    id: true,
    schoolId: true,
    academicYearId: true,
    classId: true,
    feeType: true,
    name: true,
    amount: true,
    dueDay: true,
    isRecurring: true,
    createdAt: true,
} as const;

const feeCollectionSelect = {
    id: true,
    schoolId: true,
    studentId: true,
    academicYearId: true,
    feeStructureId: true,
    feeType: true,
    billingMonth: true,
    billingYear: true,
    amount: true,
    discount: true,
    waiverReason: true,
    paidAmount: true,
    status: true,
    paymentMethod: true,
    transactionId: true,
    receiptNo: true,
    paidAt: true,
    collectedBy: true,
    createdAt: true,
    updatedAt: true,
} as const;

// ══════════════════════════════════════════════════════════════
// FEE STRUCTURE SERVICE
// ══════════════════════════════════════════════════════════════

export const feeStructureService = {
    async list(schoolId: string, query: ListFeeStructuresQuery) {
        const where: Prisma.FeeStructureWhereInput = { schoolId };

        if (query.academicYearId) where.academicYearId = query.academicYearId;
        if (query.classId) where.classId = query.classId;
        if (query.feeType) where.feeType = query.feeType;

        const data = await prisma.feeStructure.findMany({
            where,
            select: {
                ...feeStructureSelect,
                class: { select: { id: true, name: true } },
                academicYear: { select: { id: true, name: true, year: true } },
            },
            orderBy: [{ academicYearId: "desc" }, { classId: "asc" }],
        });

        // Convert Decimal → number for JSON serialisation
        return data.map((fs) => ({
            ...fs,
            amount: Number(fs.amount),
        }));
    },

    async getById(schoolId: string, id: string) {
        const fs = await prisma.feeStructure.findFirst({
            where: { id, schoolId },
            select: {
                ...feeStructureSelect,
                class: { select: { id: true, name: true } },
                academicYear: { select: { id: true, name: true, year: true } },
                _count: { select: { collections: true } },
            },
        });

        if (!fs) throw new Error("FEE_STRUCTURE_NOT_FOUND");

        return { ...fs, amount: Number(fs.amount) };
    },

    async create(schoolId: string, input: CreateFeeStructureInput) {
        // Validate academic year belongs to school
        const academicYear = await prisma.academicYear.findFirst({
            where: { id: input.academicYearId, schoolId },
        });
        if (!academicYear) throw new Error("ACADEMIC_YEAR_NOT_FOUND");

        // Validate class belongs to school
        const cls = await prisma.class.findFirst({
            where: {
                id: input.classId,
                schoolWing: { schoolId },
            },
        });
        if (!cls) throw new Error("CLASS_NOT_FOUND");

        // Unique: one feeType per class per academic year
        const existing = await prisma.feeStructure.findUnique({
            where: {
                academicYearId_classId_feeType: {
                    academicYearId: input.academicYearId,
                    classId: input.classId,
                    feeType: input.feeType,
                },
            },
        });
        if (existing) throw new Error("FEE_STRUCTURE_CONFLICT");

        const fs = await prisma.feeStructure.create({
            data: { schoolId, ...input },
            select: feeStructureSelect,
        });

        return { ...fs, amount: Number(fs.amount) };
    },

    async update(schoolId: string, id: string, input: UpdateFeeStructureInput) {
        const fs = await prisma.feeStructure.findFirst({
            where: { id, schoolId },
        });
        if (!fs) throw new Error("FEE_STRUCTURE_NOT_FOUND");

        // If feeType is changing, check the new combination is unique
        if (input.feeType && input.feeType !== fs.feeType) {
            const conflict = await prisma.feeStructure.findUnique({
                where: {
                    academicYearId_classId_feeType: {
                        academicYearId: fs.academicYearId,
                        classId: fs.classId,
                        feeType: input.feeType,
                    },
                },
            });
            if (conflict) throw new Error("FEE_STRUCTURE_CONFLICT");
        }

        const updated = await prisma.feeStructure.update({
            where: { id },
            data: input,
            select: feeStructureSelect,
        });

        return { ...updated, amount: Number(updated.amount) };
    },

    async delete(schoolId: string, id: string) {
        const fs = await prisma.feeStructure.findFirst({
            where: { id, schoolId },
        });
        if (!fs) throw new Error("FEE_STRUCTURE_NOT_FOUND");

        // Guard: don't allow deletion if collections exist
        const collectionCount = await prisma.feeCollection.count({
            where: { feeStructureId: id },
        });
        if (collectionCount > 0)
            throw new Error("FEE_STRUCTURE_HAS_COLLECTIONS");

        await prisma.feeStructure.delete({ where: { id } });
    },
};

// ══════════════════════════════════════════════════════════════
// FEE COLLECTION SERVICE
// ══════════════════════════════════════════════════════════════

export const feeCollectionService = {
    async list(schoolId: string, query: ListFeeCollectionsQuery) {
        const {
            page = 1,
            limit = 20,
            studentId,
            status,
            feeType,
            billingMonth,
            billingYear,
            academicYearId,
        } = query;

        const skip = (page - 1) * limit;

        const where: Prisma.FeeCollectionWhereInput = { schoolId };

        if (studentId) where.studentId = studentId;
        if (status) where.status = status;
        if (feeType) where.feeType = feeType;
        if (billingMonth !== undefined) where.billingMonth = billingMonth;
        if (billingYear !== undefined) where.billingYear = billingYear;
        if (academicYearId) where.academicYearId = academicYearId;

        const [collections, total] = await Promise.all([
            prisma.feeCollection.findMany({
                where,
                skip,
                take: limit,
                select: {
                    ...feeCollectionSelect,
                    student: {
                        select: {
                            id: true,
                            name: true,
                            studentId: true,
                            section: {
                                select: {
                                    name: true,
                                    class: { select: { name: true } },
                                },
                            },
                        },
                    },
                },
                orderBy: { createdAt: "desc" },
            }),
            prisma.feeCollection.count({ where }),
        ]);

        return {
            data: collections.map((c) => ({
                ...c,
                amount: Number(c.amount),
                discount: Number(c.discount),
                paidAmount: Number(c.paidAmount),
            })),
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    },

    async getById(schoolId: string, id: string) {
        const collection = await prisma.feeCollection.findFirst({
            where: { id, schoolId },
            select: {
                ...feeCollectionSelect,
                student: {
                    select: {
                        id: true,
                        name: true,
                        studentId: true,
                        section: {
                            select: {
                                name: true,
                                class: { select: { name: true } },
                            },
                        },
                    },
                },
                feeStructure: {
                    select: {
                        id: true,
                        name: true,
                        feeType: true,
                        amount: true,
                    },
                },
            },
        });

        if (!collection) throw new Error("FEE_COLLECTION_NOT_FOUND");

        return {
            ...collection,
            amount: Number(collection.amount),
            discount: Number(collection.discount),
            paidAmount: Number(collection.paidAmount),
        };
    },

    async create(
        schoolId: string,
        collectedBy: string,
        input: CreateFeeCollectionInput,
    ) {
        // Validate student belongs to school
        const student = await prisma.student.findFirst({
            where: { id: input.studentId, schoolId },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        // Validate academic year
        const academicYear = await prisma.academicYear.findFirst({
            where: { id: input.academicYearId, schoolId },
        });
        if (!academicYear) throw new Error("ACADEMIC_YEAR_NOT_FOUND");

        // Validate feeStructure if provided
        if (input.feeStructureId) {
            const fs = await prisma.feeStructure.findFirst({
                where: { id: input.feeStructureId, schoolId },
            });
            if (!fs) throw new Error("FEE_STRUCTURE_NOT_FOUND");
        }

        // Derive status from amounts
        const paidAmount = input.paidAmount ?? 0;
        const discount = input.discount ?? 0;
        const effectiveAmount = input.amount - discount;

        let status: PaymentStatus = input.status ?? "UNPAID";
        if (!input.status) {
            if (paidAmount <= 0) status = "UNPAID";
            else if (paidAmount >= effectiveAmount) status = "PAID";
            else status = "PARTIAL";
        }

        const paidAt =
            status === "PAID" || status === "PARTIAL" ? new Date() : null;

        // Generate receipt only when at least partially paid
        const receiptNo = paidAmount > 0 ? generateReceiptNo() : null;

        const collection = await prisma.feeCollection.create({
            data: {
                schoolId,
                studentId: input.studentId,
                academicYearId: input.academicYearId,
                feeStructureId: input.feeStructureId,
                feeType: input.feeType,
                billingMonth: input.billingMonth,
                billingYear: input.billingYear,
                amount: input.amount,
                discount,
                waiverReason: input.waiverReason,
                paidAmount,
                status,
                paymentMethod: input.paymentMethod,
                transactionId: input.transactionId,
                receiptNo,
                paidAt,
                collectedBy,
            },
            select: feeCollectionSelect,
        });

        return {
            ...collection,
            amount: Number(collection.amount),
            discount: Number(collection.discount),
            paidAmount: Number(collection.paidAmount),
        };
    },

    async update(
        schoolId: string,
        id: string,
        input: UpdateFeeCollectionInput,
    ) {
        const collection = await prisma.feeCollection.findFirst({
            where: { id, schoolId },
        });
        if (!collection) throw new Error("FEE_COLLECTION_NOT_FOUND");

        // Cannot update a WAIVED collection
        if (collection.status === "WAIVED" && input.status !== "WAIVED") {
            throw new Error("FEE_COLLECTION_WAIVED");
        }

        const currentAmount = Number(collection.amount);
        const newDiscount =
            input.discount !== undefined
                ? input.discount
                : Number(collection.discount);
        const newPaidAmount =
            input.paidAmount !== undefined
                ? input.paidAmount
                : Number(collection.paidAmount);

        const effectiveAmount = currentAmount - newDiscount;

        // Validate amounts
        if (newDiscount > currentAmount)
            throw new Error("DISCOUNT_EXCEEDS_AMOUNT");
        if (newPaidAmount > effectiveAmount)
            throw new Error("PAID_AMOUNT_EXCEEDS_DUE");

        // Derive new status if amounts changed
        let newStatus = input.status;
        if (!newStatus) {
            if (input.status === "WAIVED") {
                newStatus = "WAIVED";
            } else if (newPaidAmount <= 0) {
                newStatus = "UNPAID";
            } else if (newPaidAmount >= effectiveAmount) {
                newStatus = "PAID";
            } else {
                newStatus = "PARTIAL";
            }
        }

        // Stamp paidAt when transitioning to PAID
        const paidAt =
            (newStatus === "PAID" || newStatus === "PARTIAL") &&
            collection.paidAt === null
                ? new Date()
                : collection.paidAt;

        // Generate receipt if payment has now been recorded and no receipt exists
        const receiptNo =
            !collection.receiptNo && newPaidAmount > 0
                ? generateReceiptNo()
                : collection.receiptNo;

        const updated = await prisma.feeCollection.update({
            where: { id },
            data: {
                discount: newDiscount,
                waiverReason: input.waiverReason,
                paidAmount: newPaidAmount,
                status: newStatus,
                paymentMethod: input.paymentMethod,
                transactionId: input.transactionId,
                paidAt,
                receiptNo,
            },
            select: feeCollectionSelect,
        });

        return {
            ...updated,
            amount: Number(updated.amount),
            discount: Number(updated.discount),
            paidAmount: Number(updated.paidAmount),
        };
    },

    // ── Due Report ─────────────────────────────────────────────

    async dueReport(schoolId: string, query: DueReportQuery) {
        const { academicYearId, classId, sectionId } = query;

        // Build student filter
        const studentWhere: Prisma.StudentWhereInput = {
            schoolId,
            isActive: true,
        };

        if (sectionId) {
            studentWhere.sectionId = sectionId;
        } else if (classId) {
            studentWhere.section = { classId };
        }

        const students = await prisma.student.findMany({
            where: studentWhere,
            select: {
                id: true,
                name: true,
                studentId: true,
                section: {
                    select: {
                        name: true,
                        class: { select: { name: true } },
                    },
                },
            },
        });

        const studentIds = students.map((s) => s.id);

        // Fetch all non-paid, non-waived collections for these students
        const collectionsWhere: Prisma.FeeCollectionWhereInput = {
            schoolId,
            studentId: { in: studentIds },
            status: { in: ["UNPAID", "PARTIAL"] },
        };
        if (academicYearId) collectionsWhere.academicYearId = academicYearId;

        const collections = await prisma.feeCollection.findMany({
            where: collectionsWhere,
            select: {
                id: true,
                studentId: true,
                feeType: true,
                billingMonth: true,
                billingYear: true,
                amount: true,
                discount: true,
                paidAmount: true,
                status: true,
            },
        });

        // Group collections per student and compute outstanding
        const collectionMap = new Map<string, typeof collections>();
        for (const col of collections) {
            if (!collectionMap.has(col.studentId)) {
                collectionMap.set(col.studentId, []);
            }
            collectionMap.get(col.studentId)!.push(col);
        }

        const report = students
            .map((student) => {
                const dues = collectionMap.get(student.id) ?? [];
                const studentDues = dues.map((d) => {
                    const amount = Number(d.amount);
                    const discount = Number(d.discount);
                    const paidAmount = Number(d.paidAmount);
                    const outstanding = amount - discount - paidAmount;
                    return {
                        id: d.id,
                        feeType: d.feeType,
                        billingMonth: d.billingMonth,
                        billingYear: d.billingYear,
                        amount,
                        paidAmount,
                        outstanding,
                        status: d.status,
                    };
                });

                const totalDue = studentDues.reduce(
                    (sum, d) => sum + d.outstanding,
                    0,
                );

                return {
                    studentId: student.id,
                    studentName: student.name,
                    studentRoll: student.studentId,
                    sectionName: student.section.name,
                    className: student.section.class.name,
                    totalDue,
                    collections: studentDues,
                };
            })
            .filter((s) => s.totalDue > 0) // only students with outstanding dues
            .sort((a, b) => b.totalDue - a.totalDue);

        return report;
    },

    // ── Fee Summary ────────────────────────────────────────────

    async summary(schoolId: string, query: FeeSummaryQuery) {
        const { academicYearId, billingMonth, billingYear } = query;

        const where: Prisma.FeeCollectionWhereInput = { schoolId };
        if (academicYearId) where.academicYearId = academicYearId;
        if (billingMonth !== undefined) where.billingMonth = billingMonth;
        if (billingYear !== undefined) where.billingYear = billingYear;

        // Aggregate totals
        const [aggregate, byStatus, byFeeType] = await Promise.all([
            prisma.feeCollection.aggregate({
                where,
                _sum: { amount: true, paidAmount: true, discount: true },
                _count: { id: true },
            }),
            prisma.feeCollection.groupBy({
                by: ["status"],
                where,
                _sum: { amount: true, paidAmount: true },
                _count: { id: true },
            }),
            prisma.feeCollection.groupBy({
                by: ["feeType"],
                where,
                _sum: { amount: true, paidAmount: true },
                _count: { id: true },
                orderBy: { _sum: { amount: "desc" } },
            }),
        ]);

        const totalBilled = Number(aggregate._sum.amount ?? 0);
        const totalCollected = Number(aggregate._sum.paidAmount ?? 0);
        const totalDiscount = Number(aggregate._sum.discount ?? 0);
        const totalOutstanding = totalBilled - totalDiscount - totalCollected;

        return {
            totalBilled,
            totalCollected,
            totalDiscount,
            totalOutstanding,
            totalCount: aggregate._count.id,
            byStatus: byStatus.map((r) => ({
                status: r.status,
                billed: Number(r._sum.amount ?? 0),
                collected: Number(r._sum.paidAmount ?? 0),
                count: r._count.id,
            })),
            byFeeType: byFeeType.map((r) => ({
                feeType: r.feeType,
                billed: Number(r._sum.amount ?? 0),
                collected: Number(r._sum.paidAmount ?? 0),
                count: r._count.id,
            })),
        };
    },
};

// ── My Fees (student / parent self-service) ───────────────────

export const getMyFeesService = async (
    input: GetMyFeesInput,
    requesterId: string, // the logged-in user's id
    requesterRole: string,
) => {
    const { schoolId } = input.params;
    const { studentId, academicYearId, status, billingYear } = input.query;

    // Ownership check for PARENT / STUDENT roles
    if (requesterRole === "PARENT" || requesterRole === "STUDENT") {
        const student = await prisma.student.findFirst({
            where: {
                id: studentId,
                schoolId,
                // parent must own this student; student must be themselves
                ...(requesterRole === "PARENT"
                    ? { parentUserId: requesterId }
                    : { userId: requesterId }),
            },
        });
        if (!student) {
            throw new Error("STUDENT_NOT_FOUND");
        }
    }

    const collections = await prisma.feeCollection.findMany({
        where: {
            schoolId,
            studentId,
            ...(academicYearId && { academicYearId }),
            ...(status && { status }),
            ...(billingYear && { billingYear }),
        },
        select: {
            id: true,
            feeType: true,
            billingMonth: true,
            billingYear: true,
            amount: true,
            discount: true,
            paidAmount: true,
            status: true,
            receiptNo: true,
            paidAt: true,
            feeStructure: { select: { name: true, dueDay: true } },
            academicYear: { select: { id: true, name: true } },
        },
        orderBy: [{ billingYear: "desc" }, { billingMonth: "desc" }],
    });

    const summary = collections.reduce(
        (acc, c) => {
            const due =
                Number(c.amount) - Number(c.discount) - Number(c.paidAmount);
            acc.totalBilled += Number(c.amount);
            acc.totalPaid += Number(c.paidAmount);
            acc.totalDue += due > 0 ? due : 0;
            return acc;
        },
        { totalBilled: 0, totalPaid: 0, totalDue: 0 },
    );

    // Attach computed dueDate and dueAmount per record
    const fees = collections.map((c) => ({
        ...c,
        dueAmount: Math.max(
            0,
            Number(c.amount) - Number(c.discount) - Number(c.paidAmount),
        ),
        dueDate:
            c.billingMonth && c.feeStructure?.dueDay
                ? new Date(
                      c.billingYear,
                      c.billingMonth - 1,
                      c.feeStructure.dueDay,
                  )
                : null,
    }));

    return { summary, fees };
};
