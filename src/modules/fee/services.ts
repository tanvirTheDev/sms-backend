/** @format */
import { PaymentStatus, Prisma } from "../../generated/prisma/browser";
import { generateNextReceiptNumber } from "../../lib/idGenerator";
import { prisma } from "../../lib/prisma";
import {
    getNextCounterValue,
    getSchoolSettings,
} from "../school-settings/service";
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

// function generateReceiptNo(): string {
//     const timestamp = Date.now().toString(36).toUpperCase();
//     const random = Math.random().toString(36).substring(2, 6).toUpperCase();
//     return `RCP-${timestamp}-${random}`;
// }

// // Before saving FeeCollection, generate receiptNo:
// const seq = await getNextCounterValue(schoolId, "RECEIPT_NUMBER");
// const receiptNo = generateReceiptNo({
//     format: settings.receiptNumberFormat,
//     prefix: settings.receiptPrefix,
//     seq,
// });
// Then: prisma.feeCollection.create({ data: { ...data, receiptNo } })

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

function deriveStatus(
    amount: number,
    discount: number,
    paidAmount: number,
    explicitStatus?: PaymentStatus,
): PaymentStatus {
    if (explicitStatus) return explicitStatus;

    const effectiveAmount = amount - discount;
    if (paidAmount <= 0) return PaymentStatus.UNPAID;
    if (paidAmount >= effectiveAmount) return PaymentStatus.PAID;
    return PaymentStatus.PARTIAL;
}
/** Coerce Prisma Decimal fields to JS numbers for JSON response. */
function coerceDecimals<
    T extends { amount: unknown; discount: unknown; paidAmount: unknown },
>(record: T) {
    return {
        ...record,
        amount: Number(record.amount),
        discount: Number(record.discount),
        paidAmount: Number(record.paidAmount),
    };
}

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
        // ── 1. Validate student belongs to school ──────────────────
        const student = await prisma.student.findFirst({
            where: { id: input.studentId, schoolId },
            select: { id: true },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        // ── 2. Validate academic year belongs to school ────────────
        const academicYear = await prisma.academicYear.findFirst({
            where: { id: input.academicYearId, schoolId },
            select: { id: true },
        });
        if (!academicYear) throw new Error("ACADEMIC_YEAR_NOT_FOUND");

        // ── 3. Validate feeStructure if provided ───────────────────
        if (input.feeStructureId) {
            const fs = await prisma.feeStructure.findFirst({
                where: { id: input.feeStructureId, schoolId },
                select: { id: true },
            });
            if (!fs) throw new Error("FEE_STRUCTURE_NOT_FOUND");
        }

        // ── 4. Load settings (needed for late fee + receipt format) ─
        const settings = await getSchoolSettings(schoolId);

        // ── 5. Compute core amounts ────────────────────────────────
        const amount = Number(input.amount);
        const discount = Number(input.discount ?? 0);
        const paidAmount = Number(input.paidAmount ?? 0);

        // Guard: discount must not exceed amount
        if (discount > amount) throw new Error("DISCOUNT_EXCEEDS_AMOUNT");

        // Guard: paidAmount must not exceed effective amount
        const effectiveAmount = amount - discount;
        if (paidAmount > effectiveAmount)
            throw new Error("PAID_AMOUNT_EXCEEDS_DUE");

        const status = deriveStatus(
            amount,
            discount,
            paidAmount,
            input.status as PaymentStatus | undefined,
        );
        const paidAt =
            status === PaymentStatus.PAID || status === PaymentStatus.PARTIAL
                ? new Date()
                : null;

        // ── 6. Check late fee ──────────────────────────────────────
        // Conditions (all must be true):
        //  a. TUITION fee type only — not admission/exam/board/etc.
        //  b. lateFeeEnabled is true in school settings.
        //  c. lateFeeAfterDay is configured.
        //  d. lateFeeAmount is set and > 0.
        //  e. Today's date is past lateFeeAfterDay.
        //  f. Student is actually paying now (paidAmount > 0) —
        //     no point creating a fine on an UNPAID demand notice.
        const todayDate = new Date().getDate();

        const shouldChargeLate =
            input.feeType === "TUITION" &&
            settings.lateFeeEnabled === true &&
            settings.lateFeeAfterDay !== null &&
            settings.lateFeeAfterDay !== undefined &&
            settings.lateFeeAmount !== null &&
            settings.lateFeeAmount !== undefined &&
            Number(settings.lateFeeAmount) > 0 &&
            paidAmount > 0 &&
            todayDate > settings.lateFeeAfterDay;

        // ── 7. Run in transaction ──────────────────────────────────
        return await prisma.$transaction(async (tx) => {
            // Receipt for main fee — generated only when money changes hands
            const receiptNo =
                paidAmount > 0
                    ? await generateNextReceiptNumber(schoolId)
                    : null;

            // Main fee record
            const collection = await tx.feeCollection.create({
                data: {
                    schoolId,
                    studentId: input.studentId,
                    academicYearId: input.academicYearId,
                    feeStructureId: input.feeStructureId ?? null,
                    feeType: input.feeType,
                    billingMonth: input.billingMonth ?? null,
                    billingYear: input.billingYear,
                    amount,
                    discount,
                    waiverReason: input.waiverReason ?? null,
                    paidAmount,
                    status,
                    paymentMethod: input.paymentMethod ?? null,
                    transactionId: input.transactionId ?? null,
                    receiptNo,
                    paidAt,
                    collectedBy,
                },
                select: feeCollectionSelect,
            });

            // Late fee — separate FINE record so it is auditable
            let lateFeeCollection = null;

            if (shouldChargeLate) {
                const lateFeeAmount = Number(settings.lateFeeAmount);
                const lateReceiptNo = await generateNextReceiptNumber(schoolId);
                const banglaToday = todayDate.toLocaleString("bn-BD");
                const banglaMonth = input.billingMonth
                    ? new Date(0, input.billingMonth - 1).toLocaleString(
                          "bn-BD",
                          { month: "long" },
                      )
                    : "";

                lateFeeCollection = await tx.feeCollection.create({
                    data: {
                        schoolId,
                        studentId: input.studentId,
                        academicYearId: input.academicYearId,
                        feeStructureId: null,
                        feeType: "FINE",
                        billingMonth: input.billingMonth ?? null,
                        billingYear: input.billingYear,
                        amount: lateFeeAmount,
                        discount: 0,
                        // Human-readable reason in Bengali for the receipt
                        waiverReason: `বিলম্ব ফি — ${banglaMonth} মাসের ${banglaToday} তারিখে পরিশোধ`,
                        paidAmount: lateFeeAmount, // always fully paid at counter
                        status: PaymentStatus.PAID,
                        paymentMethod: input.paymentMethod ?? null,
                        transactionId: null,
                        receiptNo: lateReceiptNo,
                        paidAt: new Date(),
                        collectedBy,
                    },
                    select: feeCollectionSelect,
                });
            }

            return {
                collection: coerceDecimals(collection),
                lateFeeCollection: lateFeeCollection
                    ? coerceDecimals(lateFeeCollection)
                    : null,
                lateFeeCharged: shouldChargeLate,
            };
        });
    },

    // ════════════════════════════════════════════════════════════════
    // UPDATE
    // ════════════════════════════════════════════════════════════════

    async update(
        schoolId: string,
        id: string,
        collectedBy: string,
        requesterRole: string, // from req.user.role — needed for waiver guard
        input: UpdateFeeCollectionInput,
    ) {
        // ── 1. Fetch existing record ───────────────────────────────
        const existing = await prisma.feeCollection.findFirst({
            where: { id, schoolId },
        });
        if (!existing) throw new Error("FEE_COLLECTION_NOT_FOUND");

        // ── 2. Block updates on already-WAIVED records ─────────────
        // A waived fee is a closed record. The only allowed update is
        // correcting the waiverReason note — amounts are frozen.
        if (existing.status === PaymentStatus.WAIVED) {
            const onlyUpdatingNote =
                Object.keys(input).length === 1 &&
                input.waiverReason !== undefined;
            if (!onlyUpdatingNote) throw new Error("FEE_COLLECTION_WAIVED");
        }

        // ── 3. Waiver / discount restriction ──────────────────────
        // If applying a discount OR setting status to WAIVED, check
        // whether school requires admin-level role for waivers.
        // This is a business rule — checked in service, not route middleware,
        // because the route cannot inspect the body before auth.
        const isApplyingWaiver =
            (input.discount !== undefined && Number(input.discount) > 0) ||
            input.status === "WAIVED";

        if (isApplyingWaiver) {
            const settings = await getSchoolSettings(schoolId);

            if (settings.waivingRequiresAdmin) {
                const WAIVER_ROLES = [
                    "SCHOOL_ADMIN",
                    "PRINCIPAL",
                    "SUPER_ADMIN",
                ];
                if (!WAIVER_ROLES.includes(requesterRole)) {
                    throw new Error("WAIVER_REQUIRES_ADMIN");
                }
            }
        }

        // ── 4. Resolve final amounts ───────────────────────────────
        // Use incoming value if provided, otherwise keep existing value.
        const amount = Number(existing.amount); // amount is never updated — immutable after creation
        const discount =
            input.discount !== undefined
                ? Number(input.discount)
                : Number(existing.discount);
        const paidAmount =
            input.paidAmount !== undefined
                ? Number(input.paidAmount)
                : Number(existing.paidAmount);

        // ── 5. Validate amounts ────────────────────────────────────
        if (discount > amount) throw new Error("DISCOUNT_EXCEEDS_AMOUNT");

        const effectiveAmount = amount - discount;
        if (paidAmount > effectiveAmount)
            throw new Error("PAID_AMOUNT_EXCEEDS_DUE");

        // ── 6. Derive new status ───────────────────────────────────
        const newStatus = deriveStatus(
            amount,
            discount,
            paidAmount,
            input.status as PaymentStatus | undefined,
        );

        // ── 7. Stamp paidAt on first payment transition ────────────
        // Preserve existing paidAt if already set — do not overwrite
        // with a later timestamp when updating a partial payment.
        const paidAt =
            newStatus === PaymentStatus.PAID ||
            newStatus === PaymentStatus.PARTIAL
                ? (existing.paidAt ?? new Date())
                : null;

        // ── 8. Generate receipt on first payment ───────────────────
        // If the record was previously UNPAID (paidAmount was 0) and
        // this update is recording the first payment, generate a receipt.
        const wasUnpaid = Number(existing.paidAmount) === 0;
        const isNowPaid = paidAmount > 0;
        const needsReceipt = wasUnpaid && isNowPaid && !existing.receiptNo;

        const receiptNo = needsReceipt
            ? await generateNextReceiptNumber(schoolId)
            : existing.receiptNo;

        // ── 9. Save ───────────────────────────────────────────────
        const updated = await prisma.feeCollection.update({
            where: { id },
            data: {
                // amount is intentionally excluded — immutable after creation
                discount,
                waiverReason: input.waiverReason ?? existing.waiverReason,
                paidAmount,
                status: newStatus,
                paymentMethod: input.paymentMethod ?? existing.paymentMethod,
                transactionId: input.transactionId ?? existing.transactionId,
                receiptNo,
                paidAt,
                collectedBy,
            },
            select: feeCollectionSelect,
        });

        return coerceDecimals(updated);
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
