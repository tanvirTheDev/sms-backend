/** @format */

import { z } from "zod";
import { ExamType, SubjectGroup } from "../../generated/prisma/enums";
import { schoolIdParamSchema } from "../school/schema";
// ══════════════════════════════════════════════════════════════
// SHARED PARAM SCHEMAS
// ══════════════════════════════════════════════════════════════

const schoolParamsSchema = z.object({
    schoolId: z.string().cuid("Invalid schoolId"),
});

export const examParamsSchema = schoolParamsSchema.extend({
    id: z.string().cuid("Invalid exam schedule id"),
});

const examIdParamsSchema = schoolParamsSchema.extend({
    examId: z.string().cuid("Invalid examId"),
});

const studentParamsSchema = schoolParamsSchema.extend({
    studentId: z.string().cuid("Invalid studentId"),
});

// ══════════════════════════════════════════════════════════════
// EXAM SCHEDULE SCHEMAS
// ══════════════════════════════════════════════════════════════

// LIST EXAM SCHEDULES
export const listExamSchedulesSchema = z.object({
    params: schoolParamsSchema,
    query: z
        .object({
            academicYearId: z
                .string()
                .cuid("Invalid academicYearId")
                .optional(),
            classId: z.string().cuid("Invalid classId").optional(),
            examType: z.nativeEnum(ExamType).optional(),
        })
        .optional()
        .default({}),
    body: z.object({}).optional(),
});

// CREATE EXAM SCHEDULE
const examScheduleBaseSchema = z
    .object({
        academicYearId: z.string().cuid("Invalid academicYearId"),
        classId: z.string().cuid("Invalid classId"),
        examType: z.nativeEnum(ExamType),
        name: z.string().min(1, "Name is required").max(150),
        startDate: z.coerce.date({
            error: "Invalid startDate",
        }),
        endDate: z.coerce.date({
            error: "Invalid endDate",
        }),
        isPublished: z.boolean().optional().default(false),
    })
    .refine((data) => data.endDate >= data.startDate, {
        message: "endDate must be on or after startDate",
        path: ["endDate"],
    });

export const createExamScheduleSchema = z.object({
    params: schoolParamsSchema,
    query: z.object({}).optional(),
    body: examScheduleBaseSchema,
});
// GET EXAM SCHEDULE
export const getExamScheduleSchema = z.object({
    params: examParamsSchema, // { schoolId, id }
    query: z.object({}).optional(),
    body: z.object({}).optional(),
});

export type GetExamScheduleInput = z.infer<typeof getExamScheduleSchema>;
// UPDATE EXAM SCHEDULE
const examScheduleUpdateBaseSchema = z.object({
    academicYearId: z.string().cuid("Invalid academicYearId").optional(),
    classId: z.string().cuid("Invalid classId").optional(),
    examType: z.nativeEnum(ExamType).optional(),
    name: z.string().min(1).max(150).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    isPublished: z.boolean().optional(),
});

export const updateExamScheduleSchema = z.object({
    params: examParamsSchema,
    query: z.object({}).optional(),
    body: examScheduleUpdateBaseSchema
        .refine((data) => Object.keys(data).length > 0, {
            message: "At least one field is required",
        })
        .refine(
            (data) =>
                !data.startDate ||
                !data.endDate ||
                data.endDate >= data.startDate,
            {
                message: "endDate must be on or after startDate",
                path: ["endDate"],
            },
        ),
});

// DELETE EXAM SCHEDULE
// DELETE /schools/:schoolId/exams/:id
export const deleteExamScheduleSchema = z.object({
    params: examParamsSchema,
    query: z.object({}).optional(),
    body: z.object({}).optional(),
});

// PUBLISH EXAM SCHEDULE
// PATCH /schools/:schoolId/exams/:examId/publish
export const publishExamScheduleSchema = z.object({
    params: z.object({
        schoolId: z.string().cuid(),
        examId: z.string().cuid(),
    }),
    body: z.object({
        isPublished: z.boolean(),
    }),
});
// ══════════════════════════════════════════════════════════════
// EXAM RESULT SCHEMAS
// ══════════════════════════════════════════════════════════════

// LIST EXAM RESULTS
// GET /schools/:schoolId/exams/:examId/results
export const listExamResultsSchema = z.object({
    params: examIdParamsSchema,
    query: z
        .object({
            sectionId: z.string().cuid("Invalid sectionId").optional(),
            subjectGroup: z.nativeEnum(SubjectGroup).optional(),
        })
        .optional()
        .default({}),
    body: z.object({}).optional(),
});

// BULK UPSERT RESULTS
// POST /schools/:schoolId/exams/:examId/results
const examResultEntrySchema = z
    .object({
        studentId: z.string().cuid("Invalid studentId"),
        subjectId: z.string().cuid("Invalid subjectId"),
        theoryMarks: z.number().min(0).nullable().optional(),
        practicalMarks: z.number().min(0).nullable().optional(),
        marksObtained: z.number().min(0, "marksObtained cannot be negative"),
        isAbsent: z.boolean().optional().default(false),
        isPracticalAbsent: z.boolean().optional().default(false),
        teacherComment: z.string().max(500).optional(),
    })
    .refine(
        (data) =>
            data.isAbsent ||
            data.theoryMarks === undefined ||
            data.theoryMarks === null ||
            data.practicalMarks === undefined ||
            data.practicalMarks === null ||
            data.theoryMarks + data.practicalMarks === data.marksObtained,
        {
            message:
                "marksObtained must equal theoryMarks + practicalMarks when both are provided",
            path: ["marksObtained"],
        },
    );

export const bulkUpsertResultsSchema = z.object({
    params: examIdParamsSchema,
    query: z.object({}).optional(),
    body: z.object({
        sectionId: z.string().cuid("Invalid sectionId"),
        results: z
            .array(examResultEntrySchema)
            .min(1, "At least one result entry is required"),
    }),
});

// PUBLISH EXAM RESULTS
// PATCH /schools/:schoolId/exams/:examId/results/publish
export const publishExamResultsSchema = z.object({
    params: z.object({
        schoolId: z.string().cuid(),
        examId: z.string().cuid(),
    }),
    body: z.object({
        isPublished: z.boolean(),
    }),
});

// ══════════════════════════════════════════════════════════════
// STUDENT RESULT CARD SCHEMA
// ══════════════════════════════════════════════════════════════

// GET STUDENT RESULT CARD
// GET /schools/:schoolId/students/:studentId/result-card
export const getStudentResultCardSchema = z.object({
    params: studentParamsSchema,
    query: z
        .object({
            academicYearId: z
                .string()
                .cuid("Invalid academicYearId")
                .optional(),
        })
        .optional()
        .default({}),
    body: z.object({}).optional(),
});

export const getEligibilitySchema = z.object({
    params: z.object({
        schoolId: z.string().cuid("Invalid schoolId"),
        examId: z.string().cuid("Invalid examId"),
    }),
});

// ══════════════════════════════════════════════════════════════
// INFERRED TYPES
// ══════════════════════════════════════════════════════════════

export type ListExamSchedulesInput = z.infer<typeof listExamSchedulesSchema>;
export type CreateExamScheduleInput = z.infer<typeof createExamScheduleSchema>;
export type UpdateExamScheduleInput = z.infer<typeof updateExamScheduleSchema>;
export type DeleteExamScheduleInput = z.infer<typeof deleteExamScheduleSchema>;
export type PublishExamScheduleInput = z.infer<
    typeof publishExamScheduleSchema
>;

export type ListExamResultsInput = z.infer<typeof listExamResultsSchema>;
export type BulkUpsertResultsInput = z.infer<typeof bulkUpsertResultsSchema>;
export type PublishExamResultsInput = z.infer<typeof publishExamResultsSchema>;

export type GetStudentResultCardInput = z.infer<
    typeof getStudentResultCardSchema
>;
