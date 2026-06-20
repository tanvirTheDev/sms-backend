/** @format */
import { Prisma } from "../../generated/prisma/client";
import { getStudentAttendancePercent } from "../../lib/attendencePercentage";
import { prisma } from "../../lib/prisma";
import { calculateGrade } from "./grading";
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

async function getMinAttendancePercent(schoolId: string): Promise<number> {
    const settings = await prisma.schoolSettings.findUnique({
        where: { schoolId },
        select: { minAttendancePercent: true },
    });
    // Falls back to the Prisma schema default if no settings row exists yet
    return settings?.minAttendancePercent ?? 75;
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

    async publish(
        schoolId: string,
        examId: string,
        input: PublishExamScheduleInput,
    ) {
        const schedule = await prisma.examSchedule.findFirst({
            where: { id: examId, schoolId },
        });
        if (!schedule) throw new Error("EXAM_SCHEDULE_NOT_FOUND");

        return prisma.examSchedule.update({
            where: { id: examId },
            data: { isPublished: input.isPublished },
            select: scheduleSelect,
        });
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

        if (schedule.isPublished) {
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

        // ── Attendance eligibility — "shortage of attendance" ──────
        // Students below SchoolSettings.minAttendancePercent are
        // excluded from this submission rather than failing the whole
        // batch — one absent student shouldn't block grading for the
        // rest of the class. The blocked list is returned so the
        // frontend can surface it; a principal/admin can resubmit just
        // that student's result separately if they grant an exception.
        const minPercent = await getMinAttendancePercent(schoolId);
        const eligibility = await evaluateEligibility(
            validStudents.map((s) => ({ ...s, sectionId })),
            schedule.academicYearId,
            minPercent,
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
                    minRequired: minPercent,
                    reason: "ATTENDANCE_SHORTAGE",
                })),
        };
    },

    // ── Eligibility check — backs GET /exams/:examId/eligibility ────
    // Evaluates every active student in the exam's class, not just
    // students already submitted in a batch — useful for showing
    // teachers who's blocked before they even start entering marks.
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

        const minPercent = await getMinAttendancePercent(schoolId);
        const evaluations = await evaluateEligibility(
            students,
            schedule.academicYearId,
            minPercent,
        );

        const rollMap = new Map(students.map((s) => [s.id, s.studentId]));

        return {
            examId,
            minAttendancePercent: minPercent,
            totalStudents: evaluations.length,
            eligibleCount: evaluations.filter((e) => e.eligible).length,
            ineligibleCount: evaluations.filter((e) => !e.eligible).length,
            students: evaluations.map((e) => ({
                ...e,
                studentRoll: rollMap.get(e.studentId),
            })),
        };
    },

    async publish(
        schoolId: string,
        examId: string,
        input: PublishExamResultsInput,
    ) {
        const schedule = await prisma.examSchedule.findFirst({
            where: { id: examId, schoolId },
        });
        if (!schedule) throw new Error("EXAM_SCHEDULE_NOT_FOUND");

        const resultCount = await prisma.examResult.count({
            where: { examScheduleId: examId },
        });
        if (resultCount === 0) throw new Error("NO_RESULTS_TO_PUBLISH");

        return prisma.examSchedule.update({
            where: { id: examId },
            data: {
                isPublished: input.isPublished,
                resultPublishedAt: input.isPublished ? new Date() : null,
            },
            select: scheduleSelect,
        });
    },
};

// ══════════════════════════════════════════════════════════════
// STUDENT RESULT CARD SERVICE
// ══════════════════════════════════════════════════════════════

export const resultCardService = {
    async get(schoolId: string, studentId: string, query: ResultCardQuery) {
        const student = await prisma.student.findFirst({
            where: { id: studentId, schoolId },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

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
                    },
                },
                subject: {
                    select: {
                        id: true,
                        name: true,
                        nameBn: true,
                        fullMarks: true,
                        passMarks: true,
                    },
                },
            },
            orderBy: [
                { examSchedule: { startDate: "desc" } },
                { subject: { name: "asc" } },
            ],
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
};
