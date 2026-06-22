/** @format */

import { randomUUID } from "crypto";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
// import { buildSSLPayload, initPaymentSession } from "../../lib/sslcommerz";
// import type { InitiatePaymentInput } from "./payment.schema";
import { buildSSLPayload, initPaymentSession } from "./sslcommerz";
import { InitiatePaymentInput } from "./schema";

// ─── Reusable select ──────────────────────────────────────────

const sessionSelect = {
    id: true,
    tranId: true,
    amount: true,
    status: true,
    currency: true,
    storeAmount: true,
    cardBrand: true,
    cardType: true,
    bankTranId: true,
    ipnVerified: true,
    feeCollectionId: true,
    studentId: true,
    createdAt: true,
    completedAt: true,
} as const;

const MONTH_NAMES = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

// ─── Service ──────────────────────────────────────────────────

export const paymentService = {
    // ── initiate ─────────────────────────────────────────────
    // Flow (matches the diagram):
    //  1. Resolve studentId (from body or JWT)
    //  2. Load FeeStructure — validate it belongs to this school
    //  3. Validate billing period (month required if recurring)
    //  4. Find or create FeeCollection for (student, structure, period)
    //  5. Calculate outstanding — guard against already-paid
    //  6. Guard against duplicate PENDING session
    //  7. Create PENDING PaymentSession in DB
    //  8. Call SSLCommerz — mark FAILED and throw if gateway errors

    async initiate(
        schoolId: string,
        userId: string,
        input: InitiatePaymentInput,
    ) {
        const {
            feeStructureId,
            studentId: inputStudentId,
            billingMonth,
            billingYear,
        } = input;

        // ── 1. Resolve studentId ──────────────────────────────
        // Admin/accountant pass it explicitly in the body.
        // STUDENT role omits it — we look it up from their JWT userId.
        let resolvedStudentId: string;

        // ── 1. Resolve studentId ──────────────────────────────
        if (inputStudentId) {
            // Validate the explicitly passed studentId actually exists in this school
            const studentExists = await prisma.student.findFirst({
                where: { id: inputStudentId, schoolId },
                select: { id: true },
            });
            if (!studentExists) throw new AppError("STUDENT_NOT_FOUND", 404);
            resolvedStudentId = inputStudentId;
        } else {
            const student = await prisma.student.findFirst({
                where: { userId, schoolId },
                select: { id: true },
            });
            if (!student) throw new AppError("STUDENT_NOT_FOUND", 404);
            resolvedStudentId = student.id;
        }
        // ── 2. Load FeeStructure ──────────────────────────────
        const feeStructure = await prisma.feeStructure.findFirst({
            where: { id: feeStructureId, schoolId },
            select: {
                id: true,
                feeType: true,
                name: true,
                amount: true,
                isRecurring: true,
                academicYearId: true,
            },
        });
        if (!feeStructure) throw new AppError("FEE_STRUCTURE_NOT_FOUND", 404);

        // ── 3. Validate billing period ────────────────────────
        if (feeStructure.isRecurring && !billingMonth) {
            throw new AppError("BILLING_MONTH_REQUIRED", 400);
        }
        const effectiveBillingMonth = feeStructure.isRecurring
            ? billingMonth!
            : null;

        // ── 4. Find or create FeeCollection ───────────────────
        // null billingMonth is handled correctly by Prisma (IS NULL).
        let feeCollection = await prisma.feeCollection.findFirst({
            where: {
                schoolId,
                studentId: resolvedStudentId,
                feeStructureId,
                billingMonth: effectiveBillingMonth,
                billingYear,
            },
        });

        if (feeCollection) {
            if (feeCollection.status === "PAID") {
                throw new AppError("FEE_ALREADY_PAID", 409);
            }
            if (feeCollection.status === "WAIVED") {
                throw new AppError("FEE_WAIVED", 409);
            }
            // UNPAID or PARTIAL — reuse it, fall through
        } else {
            // First payment attempt for this student + fee + period
            feeCollection = await prisma.feeCollection.create({
                data: {
                    schoolId,
                    studentId: resolvedStudentId,
                    academicYearId: feeStructure.academicYearId,
                    feeStructureId,
                    feeType: feeStructure.feeType,
                    billingMonth: effectiveBillingMonth,
                    billingYear,
                    amount: feeStructure.amount,
                    discount: 0,
                    paidAmount: 0,
                    status: "UNPAID",
                },
            });
        }

        // ── 5. Calculate outstanding ──────────────────────────
        const outstanding =
            Number(feeCollection.amount) -
            Number(feeCollection.discount) -
            Number(feeCollection.paidAmount);

        if (outstanding <= 0) throw new AppError("FEE_ALREADY_PAID", 409);

        // ── 6. Guard duplicate PENDING session ────────────────────────────
        // ── 6. Guard duplicate PENDING session ────────────────────────────
        const existingPending = await prisma.paymentSession.findFirst({
            where: {
                feeCollectionId: feeCollection.id,
                status: "PENDING",
            },
            select: { id: true, createdAt: true },
        });

        if (existingPending) {
            const ageMs = Date.now() - existingPending.createdAt.getTime();
            const THIRTY_MINUTES = 30 * 60 * 1000;

            if (ageMs < THIRTY_MINUTES) {
                throw new AppError("PAYMENT_SESSION_ALREADY_PENDING", 409);
            }

            // Session is stale — cancel it so the user can retry
            await prisma.paymentSession.update({
                where: { id: existingPending.id },
                data: { status: "CANCELLED" },
            });
        }

        // ── 7. Load student + school info for SSLCommerz ──────
        const studentInfo = await prisma.student.findUnique({
            where: { id: resolvedStudentId },
            select: {
                name: true,
                guardians: {
                    where: { isEmergency: true },
                    select: { phone: true, name: true },
                    take: 1,
                },
                section: {
                    select: {
                        class: {
                            select: {
                                schoolWing: {
                                    select: {
                                        school: {
                                            select: {
                                                name: true,
                                                address: true,
                                                district: true,
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        });
        if (!studentInfo) throw new AppError("STUDENT_NOT_FOUND", 404);

        const guardian = studentInfo.guardians[0];
        const school = studentInfo.section.class.schoolWing.school;

        const productName = effectiveBillingMonth
            ? `${feeStructure.feeType} - ${MONTH_NAMES[effectiveBillingMonth - 1]} ${billingYear}`
            : `${feeStructure.feeType} - ${billingYear}`;

        // ── 8. Generate tranId + persist PENDING session ──────
        // Write to DB BEFORE calling SSLCommerz so we always have
        // an audit record even if the gateway call fails.
        const tranId = `TXN-${Date.now()}-${randomUUID()
            .slice(0, 8)
            .toUpperCase()}`;

        const session = await prisma.paymentSession.create({
            data: {
                schoolId,
                studentId: resolvedStudentId,
                initiatedBy: userId,
                feeCollectionId: feeCollection.id,
                tranId,
                amount: outstanding,
                status: "PENDING",
                currency: "BDT",
            },
            select: sessionSelect,
        });

        // ── 9. Call SSLCommerz ────────────────────────────────
        const sslPayload = buildSSLPayload({
            tranId,
            amount: outstanding,
            productName,
            customerName: guardian?.name ?? studentInfo.name,
            customerPhone: guardian?.phone ?? "01700000000",
            customerEmail: "",
            schoolName: school.name,
            schoolAddress: school.address,
            schoolDistrict: school.district,
        });

        let gatewayResponse;
        try {
            gatewayResponse = await initPaymentSession(sslPayload);
        } catch {
            await prisma.paymentSession.update({
                where: { id: session.id },
                data: { status: "FAILED" },
            });
            throw new AppError("GATEWAY_ERROR", 502);
        }

        return {
            sessionId: session.id,
            tranId,
            amount: outstanding,
            gatewayUrl: gatewayResponse.GatewayPageURL,
        };
    },

    // ── handleIpn ─────────────────────────────────────────────
    // SSLCommerz calls this server-to-server after payment.
    // We update the session + fee collection atomically.

    async handleIpn(body: Record<string, string>) {
        const {
            tran_id,
            val_id,
            status,
            store_amount,
            bank_tran_id,
            card_brand,
            card_type,
        } = body;

        const session = await prisma.paymentSession.findUnique({
            where: { tranId: tran_id },
        });

        // Unknown tran_id — log and ignore
        if (!session) throw new AppError("SESSION_NOT_FOUND", 404);

        // Already processed (idempotency) — SSLCommerz may retry
        if (session.status !== "PENDING") return { alreadyProcessed: true };

        if (status !== "VALID" && status !== "VALIDATED") {
            await prisma.paymentSession.update({
                where: { id: session.id },
                data: { status: "FAILED", gatewayResponse: body },
            });
            return { success: false };
        }

        // Atomic: mark session COMPLETED + mark fee PAID together
        await prisma.$transaction([
            prisma.paymentSession.update({
                where: { id: session.id },
                data: {
                    status: "COMPLETED",
                    valId: val_id,
                    bankTranId: bank_tran_id,
                    cardBrand: card_brand,
                    cardType: card_type,
                    storeAmount: parseFloat(store_amount),
                    ipnVerified: true,
                    gatewayResponse: body,
                    completedAt: new Date(),
                },
            }),
            prisma.feeCollection.update({
                where: { id: session.feeCollectionId },
                data: {
                    paidAmount: Number(session.amount),
                    status: "PAID",
                    paymentMethod: "MFS",
                    transactionId: tran_id,
                    paidAt: new Date(),
                },
            }),
        ]);

        return { success: true };
    },

    // ── getSessionStatus ──────────────────────────────────────
    // Frontend polls this after the browser redirect while waiting
    // for IPN to arrive and flip the status to COMPLETED.

    async getSessionStatus(schoolId: string, tranId: string) {
        const session = await prisma.paymentSession.findFirst({
            where: { tranId, schoolId },
            select: sessionSelect,
        });
        if (!session) throw new AppError("SESSION_NOT_FOUND", 404);
        return session;
    },

    // ── listSessions ──────────────────────────────────────────

    async listSessions(
        schoolId: string,
        query: {
            page: number;
            limit: number;
            studentId?: string;
            status?: string;
        },
    ) {
        const { page, limit, studentId, status } = query;

        const where = {
            schoolId,
            ...(studentId && { studentId }),
            ...(status && { status: status as any }),
        };

        const [data, total] = await prisma.$transaction([
            prisma.paymentSession.findMany({
                where,
                select: sessionSelect,
                orderBy: { createdAt: "desc" },
                skip: (page - 1) * limit,
                take: limit,
            }),
            prisma.paymentSession.count({ where }),
        ]);

        return {
            data,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    },

    // payment.service.ts

    async resolveSession(tranId: string, status: "FAILED" | "CANCELLED") {
        if (!tranId) return;

        await prisma.paymentSession.updateMany({
            where: { tranId, status: "PENDING" },
            data: { status },
        });
    },
};
