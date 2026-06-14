/** @format */

import { prisma } from "../../lib/prisma";
import type {
    LeaveApplicationBody,
    LeaveReviewBody,
    LeaveCancelBody,
} from "./schema";

// ─── Error Codes ────────────────────────────────────────────────

export const LEAVE_ERRORS = {
    STAFF_NOT_FOUND: "STAFF_NOT_FOUND",
    LEAVE_NOT_FOUND: "LEAVE_NOT_FOUND",

    /**
     * Thrown when trying to review / cancel a leave that is no longer PENDING.
     * e.g. You cannot approve an already-approved leave.
     */
    NOT_PENDING: "LEAVE_NOT_PENDING",

    /**
     * Thrown when a staff member tries to cancel or delete a leave that
     * belongs to another staff member (unless they are an admin).
     */
    NOT_OWN_LEAVE: "LEAVE_NOT_OWN_LEAVE",

    /**
     * Thrown when trying to cancel an already-CANCELLED leave.
     */
    ALREADY_CANCELLED: "LEAVE_ALREADY_CANCELLED",

    /**
     * Thrown when a staff member tries to delete a leave that is not PENDING.
     * Only PENDING leaves can be deleted outright; others must be cancelled.
     */
    CANNOT_DELETE_NON_PENDING: "LEAVE_CANNOT_DELETE_NON_PENDING",

    /**
     * BD govt-service rule: certain leave types (MATERNITY, PATERNITY, HAJJ)
     * can only be applied once per staff member's tenure.
     */
    ONCE_PER_TENURE: "LEAVE_ONCE_PER_TENURE",

    /**
     * toDate is before fromDate — caught by Zod but also enforced in service
     * as a double check.
     */
    INVALID_DATE_RANGE: "LEAVE_INVALID_DATE_RANGE",
} as const;

// ─── Leave types allowed only once per tenure (BD service rules) ─

const ONCE_PER_TENURE_TYPES = new Set(["MATERNITY", "PATERNITY", "HAJJ"]);

// ─── Admin roles allowed to act on behalf of any staff member ───

const ADMIN_ROLES = new Set(["SCHOOL_ADMIN", "PRINCIPAL", "SUPER_ADMIN"]);

// ─── Helpers ────────────────────────────────────────────────────

async function assertStaffBelongsToSchool(
    schoolId: string,
    staffId: string,
): Promise<void> {
    const staff = await prisma.staff.findFirst({
        where: { id: staffId, schoolId },
        select: { id: true },
    });
    if (!staff) throw new Error(LEAVE_ERRORS.STAFF_NOT_FOUND);
}

async function assertLeaveExists(
    schoolId: string,
    staffId: string,
    leaveId: string,
) {
    const leave = await prisma.leaveApplication.findFirst({
        where: {
            id: leaveId,
            staffId,
            staff: { schoolId },
        },
    });
    if (!leave) throw new Error(LEAVE_ERRORS.LEAVE_NOT_FOUND);
    return leave;
}

/**
 * Ensures the requester is either an admin role (SCHOOL_ADMIN / PRINCIPAL /
 * SUPER_ADMIN) or the staff member who owns this leave record.
 *
 * Used by `cancel` and `delete` to prevent one staff member from
 * cancelling/deleting another staff member's leave application.
 *
 * Throws LEAVE_ERRORS.NOT_OWN_LEAVE otherwise.
 */
async function assertOwnershipOrAdmin(
    schoolId: string,
    staffId: string,
    requesterId: string,
    requesterRole: string,
): Promise<void> {
    if (ADMIN_ROLES.has(requesterRole)) return;

    const requesterStaff = await prisma.staff.findFirst({
        where: { userId: requesterId, schoolId },
        select: { id: true },
    });
    if (!requesterStaff || requesterStaff.id !== staffId) {
        throw new Error(LEAVE_ERRORS.NOT_OWN_LEAVE);
    }
}

// ─── Leave Select ───────────────────────────────────────────────

const leaveSelect = {
    id: true,
    staffId: true,
    type: true,
    fromDate: true,
    toDate: true,
    days: true,
    year: true,
    reason: true,
    status: true,
    reviewedBy: true,
    reviewNote: true,
    reviewedAt: true,
    createdAt: true,
    staff: {
        select: {
            id: true,
            name: true,
            nameBn: true,
            designation: true,
            role: true,
            employeeId: true,
        },
    },
} as const;

// ─── Service ────────────────────────────────────────────────────

export const leaveService = {
    /**
     * List all leave applications for a staff member.
     * Optionally filter by status, type, or year.
     * Ordered by most-recent first.
     */
    async list(
        schoolId: string,
        staffId: string,
        filters: {
            status?: string;
            type?: string;
            year?: number;
        } = {},
    ) {
        await assertStaffBelongsToSchool(schoolId, staffId);

        const where: Record<string, unknown> = { staffId };
        if (filters.status) where.status = filters.status;
        if (filters.type) where.type = filters.type;
        if (filters.year !== undefined) where.year = filters.year;

        const data = await prisma.leaveApplication.findMany({
            where,
            select: leaveSelect,
            orderBy: { createdAt: "desc" },
        });

        return data;
    },

    /**
     * Get a single leave application by id.
     */
    async getById(schoolId: string, staffId: string, leaveId: string) {
        await assertStaffBelongsToSchool(schoolId, staffId);
        const data = await assertLeaveExists(schoolId, staffId, leaveId);

        return prisma.leaveApplication.findUnique({
            where: { id: data.id },
            select: leaveSelect,
        });
    },

    /**
     * Staff member applies for leave.
     *
     * Business rules enforced:
     *  1. toDate must be >= fromDate.
     *  2. MATERNITY, PATERNITY, HAJJ — only once per tenure (no existing
     *     APPROVED or PENDING record of that type for this staff member).
     */
    async create(
        schoolId: string,
        staffId: string,
        body: LeaveApplicationBody,
    ) {
        await assertStaffBelongsToSchool(schoolId, staffId);

        // Double-check date range (Zod already validates but service is source of truth)
        if (body.toDate < body.fromDate) {
            throw new Error(LEAVE_ERRORS.INVALID_DATE_RANGE);
        }

        // Enforce once-per-tenure for special leave types
        if (ONCE_PER_TENURE_TYPES.has(body.type)) {
            const existing = await prisma.leaveApplication.findFirst({
                where: {
                    staffId,
                    type: body.type,
                    status: { in: ["PENDING", "APPROVED"] },
                },
                select: { id: true },
            });
            if (existing) throw new Error(LEAVE_ERRORS.ONCE_PER_TENURE);
        }

        const data = await prisma.leaveApplication.create({
            data: {
                staffId,
                type: body.type,
                fromDate: body.fromDate,
                toDate: body.toDate,
                days: body.days,
                year: body.year ?? new Date().getFullYear(),
                reason: body.reason,
                status: "PENDING",
            },
            select: leaveSelect,
        });

        return data;
    },

    /**
     * PRINCIPAL / SCHOOL_ADMIN reviews (approves or rejects) a leave.
     *
     * Business rules:
     *  - Can only review a PENDING application.
     *  - `reviewedBy` is the userId of the reviewer (from JWT).
     *
     * Note: route-level `authorize(...REVIEWERS)` already restricts this
     * action to SCHOOL_ADMIN / PRINCIPAL, so no additional ownership check
     * is needed here.
     */
    async review(
        schoolId: string,
        staffId: string,
        leaveId: string,
        reviewerId: string,
        body: LeaveReviewBody,
    ) {
        await assertStaffBelongsToSchool(schoolId, staffId);
        const leave = await assertLeaveExists(schoolId, staffId, leaveId);

        if (leave.status !== "PENDING") {
            throw new Error(LEAVE_ERRORS.NOT_PENDING);
        }

        const data = await prisma.leaveApplication.update({
            where: { id: leaveId },
            data: {
                status: body.status,
                reviewedBy: reviewerId,
                reviewNote: body.reviewNote ?? null,
                reviewedAt: new Date(),
            },
            select: leaveSelect,
        });

        return data;
    },

    /**
     * Staff member cancels their own PENDING leave application.
     *
     * Business rules:
     *  - Only the applicant (or an admin) can cancel.
     *  - Only PENDING leaves can be cancelled.
     *  - An already-cancelled leave cannot be cancelled again.
     *
     * `requesterId`   — userId from JWT (the person making the request)
     * `requesterRole` — role from JWT (to allow admins to cancel on behalf)
     */
    async cancel(
        schoolId: string,
        staffId: string,
        leaveId: string,
        requesterId: string,
        requesterRole: string,
        body: LeaveCancelBody,
    ) {
        await assertStaffBelongsToSchool(schoolId, staffId);
        const leave = await assertLeaveExists(schoolId, staffId, leaveId);

        if (leave.status === "CANCELLED") {
            throw new Error(LEAVE_ERRORS.ALREADY_CANCELLED);
        }
        if (leave.status !== "PENDING") {
            throw new Error(LEAVE_ERRORS.NOT_PENDING);
        }

        await assertOwnershipOrAdmin(
            schoolId,
            staffId,
            requesterId,
            requesterRole,
        );

        const data = await prisma.leaveApplication.update({
            where: { id: leaveId },
            data: {
                status: "CANCELLED",
                reviewNote: body.reason ?? null,
                reviewedAt: new Date(),
                reviewedBy: requesterId,
            },
            select: leaveSelect,
        });

        return data;
    },

    /**
     * Hard-delete a leave application.
     *
     * Business rules:
     *  - Only the applicant (or an admin) can delete.
     *  - Only allowed when the leave is still PENDING.
     *
     * Useful for correcting mistakes before a reviewer sees the record.
     *
     * `requesterId`   — userId from JWT (the person making the request)
     * `requesterRole` — role from JWT (to allow admins to delete on behalf)
     */
    async delete(
        schoolId: string,
        staffId: string,
        leaveId: string,
        requesterId: string,
        requesterRole: string,
    ) {
        await assertStaffBelongsToSchool(schoolId, staffId);
        const leave = await assertLeaveExists(schoolId, staffId, leaveId);

        await assertOwnershipOrAdmin(
            schoolId,
            staffId,
            requesterId,
            requesterRole,
        );

        if (leave.status !== "PENDING") {
            throw new Error(LEAVE_ERRORS.CANNOT_DELETE_NON_PENDING);
        }

        await prisma.leaveApplication.delete({ where: { id: leaveId } });
    },

    /**
     * School-level view: list all pending leave applications across all staff.
     * Used by the PRINCIPAL / SCHOOL_ADMIN dashboard.
     */
    async listAllForSchool(
        schoolId: string,
        filters: {
            status?: string;
            type?: string;
            year?: number;
        } = {},
    ) {
        const where: Record<string, unknown> = {
            staff: { schoolId },
        };
        if (filters.status) where.status = filters.status;
        if (filters.type) where.type = filters.type;
        if (filters.year !== undefined) where.year = filters.year;

        const data = await prisma.leaveApplication.findMany({
            where,
            select: leaveSelect,
            orderBy: { createdAt: "desc" },
        });

        return data;
    },
};
