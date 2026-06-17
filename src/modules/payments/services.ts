/** @format */
import { randomUUID } from "crypto";
import {
    initPaymentSession,
    validatePayment,
    isPaymentValid,
    mapCardBrandToPaymentMethod,
    buildSSLPayload,
} from "./sslcommerz";
import { InitiatePaymentInput, SSLCommerzIPNPayload } from "./types";
import { prisma } from "../../lib/prisma";

// ─── Shared select ───────────────────────────────────────────────

const sessionSelect = {
    id: true,
    tranId: true,
    schoolId: true,
    studentId: true,
    feeCollectionId: true,
    amount: true,
    status: true,
    bankTranId: true,
    cardBrand: true,
    ipnVerified: true,
    createdAt: true,
    completedAt: true,
} as const;

// ══════════════════════════════════════════════════════════════
// PAYMENT SERVICE
// ══════════════════════════════════════════════════════════════

export const paymentService = {
    // ── Initiate ──────────────────────────────────────────────────
    async initiate(
        schoolId: string,
        userId: string,
        input: InitiatePaymentInput,
    ) {
        const { feeCollectionId, studentId: inputStudentId } = input;

        // 1. Load fee collection — must belong to this school
        const feeCollection = await prisma.feeCollection.findFirst({
            where: { id: feeCollectionId, schoolId },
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
                student: {
                    select: {
                        id: true,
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
                },
            },
        });

        if (!feeCollection) throw new Error("FEE_COLLECTION_NOT_FOUND");
        if (feeCollection.status === "PAID")
            throw new Error("FEE_ALREADY_PAID");
        if (feeCollection.status === "WAIVED") throw new Error("FEE_WAIVED");

        // 2. Determine the studentId — admin can pass one; parent/student uses own
        const resolvedStudentId = inputStudentId ?? feeCollection.studentId;

        // 3. Calculate the actual outstanding amount
        const totalAmount = Number(feeCollection.amount);
        const discount = Number(feeCollection.discount);
        const paidSoFar = Number(feeCollection.paidAmount);
        const outstanding = totalAmount - discount - paidSoFar;

        if (outstanding <= 0) throw new Error("FEE_ALREADY_PAID");

        // 4. Check for an existing PENDING session for this fee — prevent duplicates
        const existingPending = await prisma.paymentSession.findFirst({
            where: { feeCollectionId, status: "PENDING" },
        });
        if (existingPending) {
            // Return the existing session's gateway URL instead of creating a new one
            throw new Error("PAYMENT_SESSION_ALREADY_PENDING");
        }

        // 5. Build product name for SSLCommerz
        const monthNames = [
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
        const productName = feeCollection.billingMonth
            ? `${feeCollection.feeType} - ${monthNames[feeCollection.billingMonth - 1]} ${feeCollection.billingYear}`
            : `${feeCollection.feeType} - ${feeCollection.billingYear}`;

        // 6. Extract customer and school info
        const guardian = feeCollection.student.guardians[0];
        const school = feeCollection.student.section.class.schoolWing.school;

        // 7. Generate unique tran_id
        const tranId = `TXN-${Date.now()}-${randomUUID().slice(0, 8).toUpperCase()}`;

        // 8. Create PENDING session in DB — do this BEFORE calling SSLCommerz
        //    so we have a record even if SSLCommerz call fails
        const session = await prisma.paymentSession.create({
            data: {
                schoolId,
                studentId: resolvedStudentId,
                initiatedBy: userId,
                feeCollectionId,
                tranId,
                amount: outstanding,
                status: "PENDING",
                currency: "BDT",
            },
            select: sessionSelect,
        });

        // 9. Call SSLCommerz
        const sslPayload = buildSSLPayload({
            tranId,
            amount: outstanding,
            productName,
            customerName: guardian?.name ?? feeCollection.student.name,
            customerPhone: guardian?.phone ?? "01700000000",
            customerEmail: "",
            schoolName: school.name,
            schoolAddress: school.address,
            schoolDistrict: school.district,
        });

        let gatewayResponse;
        try {
            gatewayResponse = await initPaymentSession(sslPayload);
        } catch (err: any) {
            // Mark session as FAILED if SSLCommerz is unreachable
            await prisma.paymentSession.update({
                where: { id: session.id },
                data: { status: "FAILED" },
            });
            throw new Error("GATEWAY_ERROR");
        }

        return {
            sessionId: session.id,
            tranId,
            amount: outstanding,
            gatewayUrl: gatewayResponse.GatewayPageURL,
        };
    },

    // ── IPN Handler ───────────────────────────────────────────────
    async handleIPN(payload: SSLCommerzIPNPayload) {
        const { tran_id, val_id, status: ipnStatus } = payload;

        // 1. Find the session — if not found, log and return (don't throw,
        //    SSLCommerz must always receive a 200 from IPN)
        const session = await prisma.paymentSession.findUnique({
            where: { tranId: tran_id },
        });

        if (!session) {
            console.warn(`[IPN] Unknown tran_id: ${tran_id}`);
            return { received: true };
        }

        // 2. Idempotency — already processed, do nothing
        if (session.status === "COMPLETED" || session.status === "FAILED") {
            return { received: true };
        }

        // 3. Validate with SSLCommerz servers (server-to-server)
        let validation;
        try {
            validation = await validatePayment(val_id);
        } catch (err) {
            console.error(`[IPN] Validation call failed for ${tran_id}:`, err);
            return { received: true }; // SSLCommerz will retry IPN
        }

        const isValid = isPaymentValid(validation);

        if (!isValid) {
            // Mark as failed
            await prisma.paymentSession.update({
                where: { id: session.id },
                data: {
                    status: "FAILED",
                    valId: val_id,
                    gatewayResponse: payload as any,
                    ipnVerified: true,
                },
            });

            console.warn(
                `[IPN] Invalid payment for ${tran_id}: ${validation.status}`,
            );
            return { received: true };
        }

        // 4. Payment is valid — update DB atomically
        const paymentMethod = mapCardBrandToPaymentMethod(payload.card_brand);
        const now = new Date();

        await prisma.$transaction(async (tx) => {
            // 4a. Load the fee collection fresh inside the transaction
            const feeCollection = await tx.feeCollection.findUnique({
                where: { id: session.feeCollectionId },
                select: {
                    id: true,
                    amount: true,
                    discount: true,
                    paidAmount: true,
                    status: true,
                },
            });

            if (!feeCollection) throw new Error("FEE_COLLECTION_NOT_FOUND");

            // Idempotency inside transaction
            if (feeCollection.status === "PAID") return;

            const totalAmount = Number(feeCollection.amount);
            const discount = Number(feeCollection.discount);
            const paidSoFar = Number(feeCollection.paidAmount);
            const sessionAmount = Number(session.amount);
            const newPaidAmount = paidSoFar + sessionAmount;
            const effectiveAmount = totalAmount - discount;

            const newStatus =
                newPaidAmount >= effectiveAmount ? "PAID" : "PARTIAL";

            // 4b. Update the FeeCollection
            await tx.feeCollection.update({
                where: { id: session.feeCollectionId },
                data: {
                    paidAmount: newPaidAmount,
                    status: newStatus,
                    paymentMethod: paymentMethod as any,
                    transactionId: payload.bank_tran_id,
                    paidAt: now,
                    // Generate receipt if not already set
                    receiptNo: undefined, // keep existing or auto-generate in your service
                },
            });

            // 4c. Update PaymentSession
            await tx.paymentSession.update({
                where: { id: session.id },
                data: {
                    status: "COMPLETED",
                    valId: val_id,
                    bankTranId: payload.bank_tran_id,
                    cardBrand: payload.card_brand,
                    cardType: payload.card_type,
                    storeAmount: parseFloat(payload.store_amount) || 0,
                    gatewayResponse: payload as any,
                    ipnVerified: true,
                    completedAt: now,
                },
            });
        });

        console.log(`[IPN] Payment completed: ${tran_id} — ${paymentMethod}`);
        return { received: true };
    },

    // ── Get Session Status (for frontend polling) ─────────────────
    async getSessionStatus(schoolId: string, tranId: string) {
        const session = await prisma.paymentSession.findFirst({
            where: { tranId, schoolId },
            select: sessionSelect,
        });

        if (!session) throw new Error("SESSION_NOT_FOUND");

        return {
            ...session,
            amount: Number(session.amount),
        };
    },

    // ── Handle Success Redirect ───────────────────────────────────
    async handleSuccess(tranId: string) {
        const session = await prisma.paymentSession.findUnique({
            where: { tranId },
            select: {
                ...sessionSelect,
                feeCollection: {
                    select: { id: true, receiptNo: true, status: true },
                },
            },
        });

        if (!session) throw new Error("SESSION_NOT_FOUND");

        return {
            status: session.status,
            tranId: session.tranId,
            amount: Number(session.amount),
            feeCollectionId: session.feeCollectionId,
            // If IPN hasn't arrived yet, status will still be PENDING
            isPending: session.status === "PENDING",
        };
    },

    // ── Handle Fail Redirect ──────────────────────────────────────
    async handleFail(tranId: string) {
        const session = await prisma.paymentSession.findUnique({
            where: { tranId },
        });

        if (!session) throw new Error("SESSION_NOT_FOUND");

        // Only update if not already resolved by IPN
        if (session.status === "PENDING") {
            await prisma.paymentSession.update({
                where: { id: session.id },
                data: { status: "FAILED" },
            });
        }

        return { tranId, status: "FAILED" };
    },

    // ── Handle Cancel Redirect ────────────────────────────────────
    async handleCancel(tranId: string) {
        const session = await prisma.paymentSession.findUnique({
            where: { tranId },
        });

        if (!session) throw new Error("SESSION_NOT_FOUND");

        if (session.status === "PENDING") {
            await prisma.paymentSession.update({
                where: { id: session.id },
                data: { status: "CANCELLED" },
            });
        }

        return { tranId, status: "CANCELLED" };
    },

    // ── List Sessions (admin view) ────────────────────────────────
    async listSessions(
        schoolId: string,
        query: {
            page?: number;
            limit?: number;
            studentId?: string;
            status?: string;
        },
    ) {
        const { page = 1, limit = 20, studentId, status } = query;
        const skip = (page - 1) * limit;

        const where: any = { schoolId };
        if (studentId) where.studentId = studentId;
        if (status) where.status = status;

        const [sessions, total] = await Promise.all([
            prisma.paymentSession.findMany({
                where,
                skip,
                take: limit,
                select: {
                    ...sessionSelect,
                    student: {
                        select: { id: true, name: true, studentId: true },
                    },
                    feeCollection: {
                        select: {
                            id: true,
                            feeType: true,
                            billingMonth: true,
                            billingYear: true,
                        },
                    },
                },
                orderBy: { createdAt: "desc" },
            }),
            prisma.paymentSession.count({ where }),
        ]);

        return {
            data: sessions.map((s) => ({ ...s, amount: Number(s.amount) })),
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    },
};
