/** @format */
import { Prisma } from "../../generated/prisma/client";
import { ResultPublishMode } from "../../generated/prisma/enums";
import { getStudentAttendancePercent } from "../../lib/attendencePercentage";
import { prisma } from "../../lib/prisma";
import {
    sendExamScheduleSms,
    sendResultPublishedSms,
} from "./examSmsNotifications";
import { calculateGrade, computeOverallGpa } from "./grading";
import {
    CreateExamScheduleInput,
    UpdateExamScheduleInput,
    PublishExamScheduleInput,
    ListExamSchedulesQuery,
    BulkUpsertResultsInput,
    ListExamResultsQuery,
    PublishExamResultsInput,
    ResultCardQuery,
} from "./types";

// ─── Shared selects ──────────────────────────────────────────────

const scheduleSelect = {
    id: true,
    schoolId: true,
    academicYearId: true,
    classId: true,
    examType: true,
    name: true,
    startDate: true,
    endDate: true,
    resultPublishedAt: true,
    isPublished: true,
    createdAt: true,
} as const;

const resultSelect = {
    id: true,
    examScheduleId: true,
    studentId: true,
    sectionId: true,
    subjectId: true,
    theoryMarks: true,
    practicalMarks: true,
    marksObtained: true,
    grade: true,
    gpa: true,
    isAbsent: true,
    isPracticalAbsent: true,
    teacherComment: true,
    createdAt: true,
    updatedAt: true,
} as const;

// ─── School settings (exam-related subset) ────────────────────────
// One combined fetch instead of separate single-field getters — every
// caller below needs 1-3 of these fields, so this avoids redundant
// SchoolSettings queries within the same request.

async function getExamRelatedSettings(schoolId: string) {
    const settings = await prisma.schoolSettings.findUnique({
        where: { schoolId },
        select: {
            minAttendancePercent: true,
            showGpaOnResult: true,
            showPositionOnResult: true,
            resultPublishMode: true,
            notifyExamSchedule: true,
            notifyResultPublished: true,
        },
    });

    return {
        minAttendancePercent: settings?.minAttendancePercent ?? 75,
        showGpaOnResult: settings?.showGpaOnResult ?? true,
        showPositionOnResult: settings?.showPositionOnResult ?? true,
        resultPublishMode:
            settings?.resultPublishMode ?? ResultPublishMode.MANUAL,
        notifyExamSchedule: settings?.notifyExamSchedule ?? true,
        notifyResultPublished: settings?.notifyResultPublished ?? true,
    };
}

// ─── Attendance eligibility helpers ───────────────────────────────
// "শর্ট অ্যাটেন্ডেন্স" — BD schools commonly bar a student from sitting
// an exam if their attendance falls below the school-configured
// threshold (SchoolSettings.minAttendancePercent, default 75).

interface EligibilityResult {
    studentId: string;
    studentName: string;
    attendancePercent: number;
    eligible: boolean;
}

async function evaluateEligibility(
    students: { id: string; name: string; sectionId: string }[],
    academicYearId: string,
    minPercent: number,
): Promise<EligibilityResult[]> {
    return Promise.all(
        students.map(async (s) => {
            const attendancePercent = await getStudentAttendancePercent(
                s.id,
                s.sectionId,
                academicYearId,
            );
            return {
                studentId: s.id,
                studentName: s.name,
                attendancePercent,
                eligible: attendancePercent >= minPercent,
            };
        }),
    );
}

// ─── Result card helpers ───────────────────────────────────────────

async function computeStudentPosition(
    examScheduleId: string,
    sectionId: string,
    studentId: string,
): Promise<number | null> {
    // Standard "1-2-2-4" competition ranking: tied totals share a
    // position; the next distinct (lower) total continues after the
    // tie block rather than incrementing by 1 each time.
    const totals = await prisma.examResult.groupBy({
        by: ["studentId"],
        where: { examScheduleId, sectionId },
        _sum: { marksObtained: true },
    });

    if (totals.length === 0) return null;

    const ranked = totals
        .map((t) => ({
            studentId: t.studentId,
            total: Number(t._sum.marksObtained ?? 0),
        }))
        .sort((a, b) => b.total - a.total);

    let position = 0;
    let lastTotal: number | null = null;
    let rank = 0;

    for (const entry of ranked) {
        rank++;
        if (entry.total !== lastTotal) {
            position = rank;
            lastTotal = entry.total;
        }
        if (entry.studentId === studentId) return position;
    }

    return null;
}

// ─── Shared publish logic ──────────────────────────────────────────
// Used by both the manual publish endpoint and the auto-publish cron,
// so the DB update + SMS trigger never drift out of sync between them.

async function finalizePublish(
    schoolId: string,
    examId: string,
    isPublished: boolean,
    settings: { notifyResultPublished: boolean },
) {
    const updated = await prisma.examSchedule.update({
        where: { id: examId },
        data: {
            isPublished,
            resultPublishedAt: isPublished ? new Date() : null,
        },
        select: scheduleSelect,
    });

    if (isPublished && settings.notifyResultPublished) {
        await sendExamScheduleSms(schoolId, examId).catch((err) => {
            //TODO: An SMS failure must never roll back a successful publish
            console.error("[notifyResultPublished] SMS send failed", err);
        });
    }

    return updated;
}

// ══════════════════════════════════════════════════════════════
// EXAM SCHEDULE SERVICE
// ══════════════════════════════════════════════════════════════

export const examScheduleService = {
    async list(schoolId: string, query: ListExamSchedulesQuery) {
        const where: Prisma.ExamScheduleWhereInput = { schoolId };

        if (query.academicYearId) where.academicYearId = query.academicYearId;
        if (query.classId) where.classId = query.classId;
        if (query.examType) where.examType = query.examType;

        return prisma.examSchedule.findMany({
            where,
            select: {
                ...scheduleSelect,
                class: { select: { id: true, name: true } },
                academicYear: { select: { id: true, name: true, year: true } },
            },
            orderBy: [{ startDate: "desc" }],
        });
    },

    async getById(schoolId: string, id: string) {
        const schedule = await prisma.examSchedule.findFirst({
            where: { id, schoolId },
            select: {
                ...scheduleSelect,
                class: { select: { id: true, name: true } },
                academicYear: { select: { id: true, name: true, year: true } },
                _count: { select: { results: true } },
            },
        });

        if (!schedule) throw new Error("EXAM_SCHEDULE_NOT_FOUND");
        return schedule;
    },

    async create(schoolId: string, input: CreateExamScheduleInput) {
        const academicYear = await prisma.academicYear.findFirst({
            where: { id: input.academicYearId, schoolId },
        });
        if (!academicYear) throw new Error("ACADEMIC_YEAR_NOT_FOUND");

        const cls = await prisma.class.findFirst({
            where: { id: input.classId, schoolWing: { schoolId } },
        });
        if (!cls) throw new Error("CLASS_NOT_FOUND");

        const existing = await prisma.examSchedule.findUnique({
            where: {
                academicYearId_classId_examType: {
                    academicYearId: input.academicYearId,
                    classId: input.classId,
                    examType: input.examType,
                },
            },
        });
        if (existing) throw new Error("EXAM_SCHEDULE_CONFLICT");

        return prisma.examSchedule.create({
            data: { schoolId, ...input },
            select: scheduleSelect,
        });
    },

    async update(schoolId: string, id: string, input: UpdateExamScheduleInput) {
        const schedule = await prisma.examSchedule.findFirst({
            where: { id, schoolId },
        });
        if (!schedule) throw new Error("EXAM_SCHEDULE_NOT_FOUND");

        if (
            schedule.isPublished &&
            (input.startDate || input.endDate || input.examType)
        ) {
            throw new Error("EXAM_SCHEDULE_PUBLISHED");
        }

        if (input.examType && input.examType !== schedule.examType) {
            const conflict = await prisma.examSchedule.findUnique({
                where: {
                    academicYearId_classId_examType: {
                        academicYearId: schedule.academicYearId,
                        classId: schedule.classId,
                        examType: input.examType,
                    },
                },
            });
            if (conflict) throw new Error("EXAM_SCHEDULE_CONFLICT");
        }

        return prisma.examSchedule.update({
            where: { id },
            data: input,
            select: scheduleSelect,
        });
    },

    async delete(schoolId: string, id: string) {
        const schedule = await prisma.examSchedule.findFirst({
            where: { id, schoolId },
        });
        if (!schedule) throw new Error("EXAM_SCHEDULE_NOT_FOUND");

        const resultCount = await prisma.examResult.count({
            where: { examScheduleId: id },
        });
        if (resultCount > 0) throw new Error("EXAM_SCHEDULE_HAS_RESULTS");

        await prisma.examSchedule.delete({ where: { id } });
    },

    // ── Publish the exam SCHEDULE (timetable visibility) ──────────
    // Distinct from examResultService.publish() below, which publishes
    // RESULTS. Both currently write to the same isPublished column —
    // see the caveat after this file.
    async publish(
        schoolId: string,
        examId: string,
        input: PublishExamScheduleInput,
    ) {
        const schedule = await prisma.examSchedule.findFirst({
            where: { id: examId, schoolId },
        });
        if (!schedule) throw new Error("EXAM_SCHEDULE_NOT_FOUND");

        const updated = await prisma.examSchedule.update({
            where: { id: examId },
            data: { isPublished: input.isPublished },
            select: scheduleSelect,
        });

        if (input.isPublished) {
            const settings = await getExamRelatedSettings(schoolId);
            if (settings.notifyExamSchedule) {
                await sendResultPublishedSms(schoolId, examId).catch((err) => {
                    //TODO: An SMS failure must never roll back a successful publish
                    console.error("[notifyExamSchedule] SMS send failed", err);
                });
            }
        }

        return updated;
    },
};

export const getExamScheduleService = async (schoolId: string, id: string) => {
    const examSchedule = await prisma.examSchedule.findFirst({
        where: { id, class: { schoolWing: { schoolId } } },
        include: {
            academicYear: { select: { id: true, name: true } },
            class: { select: { id: true, name: true } },
        },
    });
    if (!examSchedule) throw new Error("EXAM_SCHEDULE_NOT_FOUND");
    return examSchedule;
};

// ══════════════════════════════════════════════════════════════
// EXAM RESULT SERVICE
// ══════════════════════════════════════════════════════════════

export const examResultService = {
    async list(schoolId: string, examId: string, query: ListExamResultsQuery) {
        const schedule = await prisma.examSchedule.findFirst({
            where: { id: examId, schoolId },
        });
        if (!schedule) throw new Error("EXAM_SCHEDULE_NOT_FOUND");

        const where: Prisma.ExamResultWhereInput = { examScheduleId: examId };

        if (query.sectionId) where.sectionId = query.sectionId;
        if (query.subjectGroup) {
            where.student = { subjectGroup: query.subjectGroup };
        }

        const results = await prisma.examResult.findMany({
            where,
            select: {
                ...resultSelect,
                student: { select: { id: true, name: true, studentId: true } },
                subject: { select: { id: true, name: true, nameBn: true } },
            },
            orderBy: [{ studentId: "asc" }, { subjectId: "asc" }],
        });

        return results.map((r) => ({
            ...r,
            theoryMarks: r.theoryMarks !== null ? Number(r.theoryMarks) : null,
            practicalMarks:
                r.practicalMarks !== null ? Number(r.practicalMarks) : null,
            marksObtained: Number(r.marksObtained),
            gpa: r.gpa !== null ? Number(r.gpa) : null,
        }));
    },

    async bulkUpsert(
        schoolId: string,
        examId: string,
        input: BulkUpsertResultsInput,
    ) {
        const { sectionId, results } = input;

        const schedule = await prisma.examSchedule.findFirst({
            where: { id: examId, schoolId },
        });
        if (!schedule) throw new Error("EXAM_SCHEDULE_NOT_FOUND");

        // isPublished is shared with schedule announcement — resultPublishedAt
        // is the only signal that RESULTS went out. Entry stays open until then.
        if (schedule.resultPublishedAt) {
            throw new Error("EXAM_RESULTS_ALREADY_PUBLISHED");
        }

        const section = await prisma.section.findFirst({
            where: { id: sectionId, classId: schedule.classId },
        });
        if (!section) throw new Error("SECTION_NOT_FOUND");

        const studentIds = [...new Set(results.map((r) => r.studentId))];
        const validStudents = await prisma.student.findMany({
            where: { id: { in: studentIds }, sectionId, schoolId },
            select: { id: true, name: true },
        });
        const validStudentIds = new Set(validStudents.map((s) => s.id));
        const invalidStudentIds = studentIds.filter(
            (id) => !validStudentIds.has(id),
        );
        if (invalidStudentIds.length > 0) {
            throw new Error(
                `STUDENT_NOT_IN_SECTION: ${invalidStudentIds.join(", ")}`,
            );
        }

        const subjectIds = [...new Set(results.map((r) => r.subjectId))];
        const validSubjects = await prisma.subject.findMany({
            where: { id: { in: subjectIds }, schoolId },
            select: { id: true, fullMarks: true, passMarks: true },
        });
        const subjectMap = new Map(validSubjects.map((s) => [s.id, s]));
        const invalidSubjectIds = subjectIds.filter(
            (id) => !subjectMap.has(id),
        );
        if (invalidSubjectIds.length > 0) {
            throw new Error(
                `SUBJECT_NOT_FOUND: ${invalidSubjectIds.join(", ")}`,
            );
        }

        const settings = await getExamRelatedSettings(schoolId);
        const eligibility = await evaluateEligibility(
            validStudents.map((s) => ({ ...s, sectionId })),
            schedule.academicYearId,
            settings.minAttendancePercent,
        );
        const ineligibleIds = new Set(
            eligibility.filter((e) => !e.eligible).map((e) => e.studentId),
        );

        const eligibleResults = results.filter(
            (r) => !ineligibleIds.has(r.studentId),
        );

        const upserts = eligibleResults.map((r) => {
            const subject = subjectMap.get(r.subjectId)!;
            const { grade, gpa } = calculateGrade(
                r.marksObtained,
                subject.fullMarks,
                subject.passMarks,
                r.isAbsent ?? false,
            );

            return prisma.examResult.upsert({
                where: {
                    examScheduleId_studentId_subjectId: {
                        examScheduleId: examId,
                        studentId: r.studentId,
                        subjectId: r.subjectId,
                    },
                },
                update: {
                    sectionId,
                    theoryMarks: r.theoryMarks ?? null,
                    practicalMarks: r.practicalMarks ?? null,
                    marksObtained: r.marksObtained,
                    grade,
                    gpa,
                    isAbsent: r.isAbsent ?? false,
                    isPracticalAbsent: r.isPracticalAbsent ?? false,
                    teacherComment: r.teacherComment,
                },
                create: {
                    examScheduleId: examId,
                    studentId: r.studentId,
                    sectionId,
                    subjectId: r.subjectId,
                    theoryMarks: r.theoryMarks ?? null,
                    practicalMarks: r.practicalMarks ?? null,
                    marksObtained: r.marksObtained,
                    grade,
                    gpa,
                    isAbsent: r.isAbsent ?? false,
                    isPracticalAbsent: r.isPracticalAbsent ?? false,
                    teacherComment: r.teacherComment,
                },
            });
        });

        if (upserts.length > 0) {
            await prisma.$transaction(upserts);
        }

        return {
            upserted: eligibleResults.length,
            blocked: eligibility
                .filter((e) => !e.eligible)
                .map((e) => ({
                    studentId: e.studentId,
                    studentName: e.studentName,
                    attendancePercent: e.attendancePercent,
                    minRequired: settings.minAttendancePercent,
                    reason: "ATTENDANCE_SHORTAGE",
                })),
        };
    },

    async checkEligibility(schoolId: string, examId: string) {
        const schedule = await prisma.examSchedule.findFirst({
            where: { id: examId, schoolId },
            select: { id: true, classId: true, academicYearId: true },
        });
        if (!schedule) throw new Error("EXAM_SCHEDULE_NOT_FOUND");

        const students = await prisma.student.findMany({
            where: {
                section: { classId: schedule.classId },
                schoolId,
                isActive: true,
            },
            select: { id: true, name: true, studentId: true, sectionId: true },
        });

        const settings = await getExamRelatedSettings(schoolId);
        const evaluations = await evaluateEligibility(
            students,
            schedule.academicYearId,
            settings.minAttendancePercent,
        );

        const rollMap = new Map(students.map((s) => [s.id, s.studentId]));

        return {
            examId,
            minAttendancePercent: settings.minAttendancePercent,
            totalStudents: evaluations.length,
            eligibleCount: evaluations.filter((e) => e.eligible).length,
            ineligibleCount: evaluations.filter((e) => !e.eligible).length,
            students: evaluations.map((e) => ({
                ...e,
                studentRoll: rollMap.get(e.studentId),
            })),
        };
    },

    // ── Publish RESULTS — gated by resultPublishMode ────────────────
    async publish(
        schoolId: string,
        examId: string,
        input: PublishExamResultsInput,
    ) {
        const schedule = await prisma.examSchedule.findFirst({
            where: { id: examId, schoolId },
        });
        if (!schedule) throw new Error("EXAM_SCHEDULE_NOT_FOUND");

        const settings = await getExamRelatedSettings(schoolId);

        // AUTOMATIC schools publish via the cron below, on the exam's
        // resultPublishedAt date — manual publish is disabled so the
        // two paths can't race or double-fire the SMS notification.
        if (
            settings.resultPublishMode === ResultPublishMode.AUTOMATIC &&
            input.isPublished
        ) {
            throw new Error(
                "RESULT_PUBLISH_MODE_AUTOMATIC: this school auto-publishes based on resultPublishedAt — set that on the schedule instead of publishing manually.",
            );
        }

        const resultCount = await prisma.examResult.count({
            where: { examScheduleId: examId },
        });
        if (resultCount === 0) throw new Error("NO_RESULTS_TO_PUBLISH");

        return finalizePublish(schoolId, examId, input.isPublished, settings);
    },
};

// ── Cron entry point ──────────────────────────────────────────────
// Call this on a schedule (e.g. every 5 minutes via node-cron / a
// queue worker). Only auto-publishes for schools set to AUTOMATIC.
export async function autoPublishDueResults() {
    const dueSchedules = await prisma.examSchedule.findMany({
        where: {
            isPublished: false,
            resultPublishedAt: { lte: new Date() },
        },
        select: { id: true, schoolId: true },
    });

    for (const schedule of dueSchedules) {
        const settings = await getExamRelatedSettings(schedule.schoolId);
        if (settings.resultPublishMode !== ResultPublishMode.AUTOMATIC)
            continue;

        const resultCount = await prisma.examResult.count({
            where: { examScheduleId: schedule.id },
        });
        if (resultCount === 0) continue; // nothing entered yet — skip silently

        await finalizePublish(schedule.schoolId, schedule.id, true, settings);
    }
}

// ══════════════════════════════════════════════════════════════
// STUDENT RESULT CARD SERVICE
// ══════════════════════════════════════════════════════════════

export const resultCardService = {
    async get(schoolId: string, studentId: string, query: ResultCardQuery) {
        const student = await prisma.student.findFirst({
            where: { id: studentId, schoolId },
            select: {
                id: true,
                studentId: true,
                rollNo: true,
                name: true,
                nameBn: true,
                photo: true,
                subjectGroup: true,
                guardians: { select: { relation: true, name: true, nameBn: true } },
                section: {
                    select: {
                        name: true,
                        class: {
                            select: {
                                name: true,
                                schoolWing: { select: { wing: true, shift: true } },
                            },
                        },
                    },
                },
            },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        const school = await prisma.school.findUnique({
            where: { id: schoolId },
            select: {
                name: true,
                nameBn: true,
                address: true,
                logoUrl: true,
                medium: true,
                establishedYear: true,
            },
        });

        const settings = await getExamRelatedSettings(schoolId);

        const where: Prisma.ExamResultWhereInput = {
            studentId,
            examSchedule: {
                isPublished: true,
                ...(query.academicYearId && {
                    academicYearId: query.academicYearId,
                }),
            },
        };

        const results = await prisma.examResult.findMany({
            where,
            select: {
                sectionId: true,
                theoryMarks: true,
                practicalMarks: true,
                marksObtained: true,
                grade: true,
                gpa: true,
                isAbsent: true,
                isPracticalAbsent: true,
                teacherComment: true,
                examSchedule: {
                    select: {
                        id: true,
                        name: true,
                        examType: true,
                        startDate: true,
                        resultPublishedAt: true,
                        academicYear: { select: { name: true, year: true } },
                    },
                },
                subject: {
                    select: {
                        id: true,
                        name: true,
                        nameBn: true,
                        fullMarks: true,
                        passMarks: true,
                        isFourthSubject: true,
                    },
                },
            },
            orderBy: [
                { examSchedule: { startDate: "desc" } },
                { subject: { name: "asc" } },
            ],
        });

        // Group flat subject rows into one card per exam — a BD report
        // card is "one card per exam," not one row per subject.
        type Row = (typeof results)[number];
        const cardMap = new Map<
            string,
            {
                examSchedule: Row["examSchedule"];
                sectionId: string;
                subjects: any[];
            }
        >();

        for (const r of results) {
            const key = r.examSchedule.id;
            if (!cardMap.has(key)) {
                cardMap.set(key, {
                    examSchedule: r.examSchedule,
                    sectionId: r.sectionId,
                    subjects: [],
                });
            }
            cardMap.get(key)!.subjects.push({
                subject: r.subject,
                theoryMarks:
                    r.theoryMarks !== null ? Number(r.theoryMarks) : null,
                practicalMarks:
                    r.practicalMarks !== null ? Number(r.practicalMarks) : null,
                marksObtained: Number(r.marksObtained),
                grade: r.grade,
                gpa: r.gpa !== null ? Number(r.gpa) : null,
                isAbsent: r.isAbsent,
                isPracticalAbsent: r.isPracticalAbsent,
                teacherComment: r.teacherComment,
            });
        }

        const cards = await Promise.all(
            Array.from(cardMap.values()).map(async (card) => {
                const totalMarksObtained = card.subjects.reduce(
                    (sum, s) => sum + s.marksObtained,
                    0,
                );

                const overall = computeOverallGpa(
                    card.subjects.map((s) => ({
                        gpa: s.gpa,
                        isFourthSubject: s.subject.isFourthSubject,
                        isAbsent: s.isAbsent,
                    })),
                );

                const position = await computeStudentPosition(
                    card.examSchedule.id,
                    card.sectionId,
                    studentId,
                );

                const cardResult: Record<string, unknown> = {
                    examSchedule: card.examSchedule,
                    subjects: card.subjects,
                    totalMarksObtained,
                    gpa: overall.gpa,
                    gpaWithoutAdditional: overall.gpaWithoutAdditional,
                    isFailed: overall.isFailed,
                    position,
                };

                // Strip fields the school has chosen to hide — and tell
                // the frontend what's enabled so it knows what to render.
                if (!settings.showGpaOnResult) {
                    delete cardResult.gpa;
                    delete cardResult.gpaWithoutAdditional;
                }
                if (!settings.showPositionOnResult) delete cardResult.position;

                return cardResult;
            }),
        );

        const father = student.guardians.find((g) => g.relation === "FATHER");
        const mother = student.guardians.find((g) => g.relation === "MOTHER");

        return {
            cards,
            student: {
                id: student.id,
                studentId: student.studentId,
                rollNo: student.rollNo,
                name: student.name,
                nameBn: student.nameBn,
                photo: student.photo,
                subjectGroup: student.subjectGroup,
                fatherName: father?.name ?? null,
                motherName: mother?.name ?? null,
                sectionName: student.section.name,
                className: student.section.class.name,
                wing: student.section.class.schoolWing.wing,
                shift: student.section.class.schoolWing.shift,
            },
            school,
            displaySettings: {
                showGpaOnResult: settings.showGpaOnResult,
                showPositionOnResult: settings.showPositionOnResult,
            },
        };
    },
};
