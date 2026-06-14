/** @format */

import { prisma } from "../../lib/prisma";
import type {
    BulkPromotionBody,
    // PromotionRecordItem,
    UpdateGroupBody,
} from "./schema";

// ─── Error Codes ────────────────────────────────────────────────

export const PROMOTION_ERRORS = {
    SCHOOL_NOT_FOUND: "SCHOOL_NOT_FOUND",
    ACADEMIC_YEAR_NOT_FOUND: "ACADEMIC_YEAR_NOT_FOUND",
    SECTION_NOT_FOUND: "SECTION_NOT_FOUND",
    TO_SECTION_NOT_FOUND: "PROMOTION_TO_SECTION_NOT_FOUND",
    PROMOTION_NOT_FOUND: "PROMOTION_NOT_FOUND",
    SAME_SECTION_PROMOTION: "PROMOTION_SAME_SECTION",
    TO_SECTION_SAME_ACADEMIC_YEAR: "PROMOTION_TO_SECTION_SAME_ACADEMIC_YEAR",

    /**
     * A student already has a promotion record for this academic year.
     * @@unique([studentId, academicYearId]) on the model.
     */
    ALREADY_PROMOTED: "STUDENT_ALREADY_PROMOTED",

    /**
     * One or more studentIds in the batch do not belong to fromSectionId
     * or to this school. Reported with the offending student IDs.
     */
    STUDENT_NOT_IN_SECTION: "STUDENT_NOT_IN_SECTION",

    /**
     * toSectionId does not belong to the same school.
     */
    TO_SECTION_WRONG_SCHOOL: "PROMOTION_TO_SECTION_WRONG_SCHOOL",

    /**
     * Trying to promote from a section that has already been fully processed
     * for the given academic year (all students already have records).
     */
    SECTION_ALREADY_PROCESSED: "PROMOTION_SECTION_ALREADY_PROCESSED",

    /**
     * groupChangeLog is required for group override but was omitted.
     * (Double-check — Zod already enforces this.)
     */
    GROUP_LOG_REQUIRED: "PROMOTION_GROUP_LOG_REQUIRED",

    /**
     * Trying to delete a promotion that has already moved the student to a
     * new section — dangerous to allow without explicit re-assignment.
     */
    CANNOT_DELETE_PROMOTED: "PROMOTION_CANNOT_DELETE_PROMOTED",
} as const;

// ─── Helpers ────────────────────────────────────────────────────

async function assertAcademicYearBelongsToSchool(
    schoolId: string,
    academicYearId: string,
): Promise<void> {
    const year = await prisma.academicYear.findFirst({
        where: { id: academicYearId, schoolId },
        select: { id: true },
    });
    if (!year) throw new Error(PROMOTION_ERRORS.ACADEMIC_YEAR_NOT_FOUND);
}

async function assertSectionBelongsToSchool(
    sectionId: string,
    schoolId: string,
): Promise<void> {
    const section = await prisma.section.findFirst({
        where: {
            id: sectionId,
            class: { schoolWing: { schoolId } },
        },
        select: { id: true },
    });
    if (!section) throw new Error(PROMOTION_ERRORS.SECTION_NOT_FOUND);
}

// ─── Promotion Select ─────────────────────────────────────────

const promotionSelect = {
    id: true,
    academicYearId: true,
    fromSectionId: true,
    toSectionId: true,
    status: true,
    groupAssigned: true,
    groupChangeLog: true,
    promotedAt: true,
    promotedBy: true,
    student: {
        select: {
            id: true,
            studentId: true,
            name: true,
            nameBn: true,
            gender: true,
            subjectGroup: true,
            sectionId: true,
        },
    },
    academicYear: {
        select: {
            id: true,
            name: true,
            year: true,
        },
    },
    promotedByUser: {
        select: {
            id: true,
            role: true,
        },
    },
} as const;

// ─── Service ────────────────────────────────────────────────────

export const promotionService = {
    /**
     * List promotion records for a school.
     * Can be filtered by academicYearId, fromSectionId, toSectionId,
     * status, or a single studentId.
     */
    async list(
        schoolId: string,
        filters: {
            academicYearId?: string;
            fromSectionId?: string;
            toSectionId?: string;
            status?: string;
            studentId?: string;
        } = {},
    ) {
        const where: Record<string, unknown> = {
            student: { schoolId },
        };
        if (filters.academicYearId)
            where.academicYearId = filters.academicYearId;
        if (filters.fromSectionId) where.fromSectionId = filters.fromSectionId;
        if (filters.toSectionId) where.toSectionId = filters.toSectionId;
        if (filters.status) where.status = filters.status;
        if (filters.studentId) where.studentId = filters.studentId;

        const data = await prisma.promotionRecord.findMany({
            where,
            select: promotionSelect,
            orderBy: { promotedAt: "desc" },
        });

        return data;
    },

    /**
     * Get a single promotion record by id.
     */
    async getById(schoolId: string, id: string) {
        const data = await prisma.promotionRecord.findFirst({
            where: {
                id,
                student: { schoolId },
            },
            select: promotionSelect,
        });
        if (!data) throw new Error(PROMOTION_ERRORS.PROMOTION_NOT_FOUND);
        return data;
    },

    /**
     * Bulk promote an entire section at year-end.
     *
     * Business rules enforced:
     *
     *  1. academicYearId must belong to this school.
     *  2. fromSectionId must belong to this school.
     *  3. Every studentId in `records` must belong to fromSectionId.
     *  4. Any toSectionId supplied must belong to this school.
     *  5. No student may already have a promotion record for this academic year
     *     (@@unique constraint — caught early for a clean error message).
     *  6. PROMOTED status requires toSectionId (enforced in Zod schema too).
     *  7. After creating the promotion records, students with PROMOTED status
     *     have their `sectionId` updated to `toSectionId` in Student table.
     *     Students with DROPPED status are marked `isActive: false`.
     *
     * All DB operations run inside a single transaction so a partial failure
     * rolls back cleanly.
     */
    async bulkPromote(
        schoolId: string,
        promotedByUserId: string,
        body: BulkPromotionBody,
    ) {
        await assertAcademicYearBelongsToSchool(schoolId, body.academicYearId);
        await assertSectionBelongsToSchool(body.fromSectionId, schoolId);

        // ── 1. Load all students currently in fromSectionId ──────
        const sectionStudents = await prisma.student.findMany({
            where: { sectionId: body.fromSectionId, schoolId },
            select: { id: true, isActive: true },
        });
        const sectionStudentIds = new Set(sectionStudents.map((s) => s.id));

        // ── 2. Validate every record's studentId belongs to section ──
        const invalidStudents: string[] = [];
        for (const record of body.records) {
            if (!sectionStudentIds.has(record.studentId)) {
                invalidStudents.push(record.studentId);
            }
        }
        if (invalidStudents.length > 0) {
            throw Object.assign(
                new Error(PROMOTION_ERRORS.STUDENT_NOT_IN_SECTION),
                { invalidStudents },
            );
        }

        // ── 3. Check for existing promotion records this year ────
        const existingRecords = await prisma.promotionRecord.findMany({
            where: {
                studentId: { in: body.records.map((r) => r.studentId) },
                academicYearId: body.academicYearId,
            },
            select: { studentId: true },
        });
        if (existingRecords.length > 0) {
            throw Object.assign(new Error(PROMOTION_ERRORS.ALREADY_PROMOTED), {
                studentIds: existingRecords.map((r) => r.studentId),
            });
        }

        // ── 4. Validate all toSectionIds belong to the school ───
        const toSectionIds = [
            ...new Set(
                body.records
                    .filter((r) => r.toSectionId)
                    .map((r) => r.toSectionId!),
            ),
        ];

        if (toSectionIds.length > 0) {
            const validToSections = await prisma.section.findMany({
                where: {
                    id: { in: toSectionIds },
                    class: { schoolWing: { schoolId } },
                },
                select: {
                    id: true,
                    class: { select: { academicYearId: true } },
                },
            });

            const validToSectionMap = new Map(
                validToSections.map((s) => [s.id, s.class.academicYearId]),
            );

            const invalidToSections = toSectionIds.filter(
                (id) => !validToSectionMap.has(id),
            );
            if (invalidToSections.length > 0) {
                throw Object.assign(
                    new Error(PROMOTION_ERRORS.TO_SECTION_WRONG_SCHOOL),
                    { invalidToSections },
                );
            }

            // ── 4a. toSectionId must not equal fromSectionId ──────
            const sameAsFromSection = toSectionIds.filter(
                (id) => id === body.fromSectionId,
            );
            if (sameAsFromSection.length > 0) {
                throw Object.assign(
                    new Error(PROMOTION_ERRORS.SAME_SECTION_PROMOTION),
                    { invalidToSections: sameAsFromSection },
                );
            }

            // ── 4b. toSectionId must belong to a different academic
            //        year than the source section ──────────────────
            const sameAcademicYear = toSectionIds.filter(
                (id) => validToSectionMap.get(id) === body.academicYearId,
            );
            if (sameAcademicYear.length > 0) {
                throw Object.assign(
                    new Error(PROMOTION_ERRORS.TO_SECTION_SAME_ACADEMIC_YEAR),
                    { invalidToSections: sameAcademicYear },
                );
            }
        }

        // ── 5. Run everything in a transaction ────────────────────
        const results = await prisma.$transaction(async (tx) => {
            const created: string[] = [];

            for (const record of body.records) {
                // Create promotion record
                const pr = await tx.promotionRecord.create({
                    data: {
                        studentId: record.studentId,
                        academicYearId: body.academicYearId,
                        fromSectionId: body.fromSectionId,
                        toSectionId: record.toSectionId ?? null,
                        status: record.status,
                        groupAssigned: record.groupAssigned ?? "NONE",
                        promotedBy: promotedByUserId,
                    },
                    select: { id: true, studentId: true, status: true },
                });
                created.push(pr.id);

                // Update student record based on status
                if (record.status === "PROMOTED" && record.toSectionId) {
                    await tx.student.update({
                        where: { id: record.studentId },
                        data: {
                            sectionId: record.toSectionId,
                            subjectGroup: record.groupAssigned ?? "NONE",
                        },
                    });
                }

                if (record.status === "DROPPED") {
                    await tx.student.update({
                        where: { id: record.studentId },
                        data: {
                            isActive: false,
                            droppedAt: new Date(),
                            dropReason: "Dropped during annual promotion",
                        },
                    });
                }

                if (record.status === "TRANSFERRED") {
                    await tx.student.update({
                        where: { id: record.studentId },
                        data: { isActive: false },
                    });
                }
            }

            return created;
        });

        return {
            processed: results.length,
            promotionRecordIds: results,
        };
    },

    /**
     * Override a student's subject group after promotion.
     *
     * This is a logged, audited action — required in BD schools when a student
     * switches from Science → Humanities after result review.
     * `groupChangeLog` records the reason.
     *
     * Also updates `Student.subjectGroup` to stay consistent.
     */
    async updateGroup(
        schoolId: string,
        userId: string,
        promotionId: string,
        body: UpdateGroupBody,
    ) {
        const existing = await prisma.promotionRecord.findFirst({
            where: {
                id: promotionId,
                student: { schoolId },
            },
            select: {
                id: true,
                studentId: true,
                status: true,
            },
        });
        if (!existing) throw new Error(PROMOTION_ERRORS.PROMOTION_NOT_FOUND);

        const [updatedPromotion] = await prisma.$transaction([
            prisma.promotionRecord.update({
                where: { id: promotionId },
                data: {
                    groupAssigned: body.groupAssigned,
                    groupChangeLog: body.groupChangeLog,
                    promotedBy: userId,
                    promotedAt: new Date(),
                },
                select: promotionSelect,
            }),
            // Keep Student.subjectGroup in sync
            prisma.student.update({
                where: { id: existing.studentId },
                data: { subjectGroup: body.groupAssigned },
            }),
        ]);

        return updatedPromotion;
    },

    /**
     * Delete a promotion record.
     *
     * Business rule: Only FAILED, DETAINED, DROPPED, or TRANSFERRED records
     * can be deleted. PROMOTED records are blocked because the student has
     * already moved to a new section — deleting without re-assigning the
     * section would leave the student in an inconsistent state.
     *
     * Admins who need to undo a PROMOTED record must manually update the
     * student's section first.
     */
    async delete(schoolId: string, id: string) {
        const existing = await prisma.promotionRecord.findFirst({
            where: {
                id,
                student: { schoolId },
            },
            select: { id: true, status: true },
        });
        if (!existing) throw new Error(PROMOTION_ERRORS.PROMOTION_NOT_FOUND);

        if (existing.status === "PROMOTED") {
            throw new Error(PROMOTION_ERRORS.CANNOT_DELETE_PROMOTED);
        }

        await prisma.promotionRecord.delete({ where: { id } });
    },
};
