/** @format */

import { prisma } from '../../lib/prisma'
import type {
  CreateExamScheduleInput,
  UpdateExamScheduleInput,
  ListExamSchedulesQuery,
  BulkUpsertResultsInput,
  ListResultsQuery,
} from './types'

// BD GPA-5 grading
function calcGrade(marks: number): { grade: string; gpa: number } {
  if (marks >= 80) return { grade: 'A+', gpa: 5.0 }
  if (marks >= 70) return { grade: 'A', gpa: 4.0 }
  if (marks >= 60) return { grade: 'A-', gpa: 3.5 }
  if (marks >= 50) return { grade: 'B', gpa: 3.0 }
  if (marks >= 40) return { grade: 'C', gpa: 2.0 }
  if (marks >= 33) return { grade: 'D', gpa: 1.0 }
  return { grade: 'F', gpa: 0.0 }
}

export const examService = {
  // ── Schedules ──────────────────────────────────────────────

  async listSchedules(schoolId: string, query: ListExamSchedulesQuery) {
    const where: any = { schoolId }
    if (query.classId) where.classId = query.classId
    if (query.academicYearId) where.academicYearId = query.academicYearId
    if (query.examType) where.examType = query.examType
    if (query.isPublished !== undefined) where.isPublished = query.isPublished

    const schedules = await prisma.examSchedule.findMany({
      where,
      select: {
        id: true, schoolId: true, academicYearId: true, classId: true,
        examType: true, name: true, startDate: true, endDate: true,
        resultPublishedAt: true, isPublished: true, createdAt: true,
        class: { select: { id: true, name: true } },
        academicYear: { select: { id: true, name: true, year: true } },
        _count: { select: { results: true } },
      },
      orderBy: [{ startDate: 'desc' }],
    })
    return schedules
  },

  async getSchedule(schoolId: string, id: string) {
    const schedule = await prisma.examSchedule.findFirst({
      where: { id, schoolId },
      include: {
        class: { select: { id: true, name: true } },
        academicYear: { select: { id: true, name: true, year: true } },
      },
    })
    if (!schedule) throw new Error('EXAM_SCHEDULE_NOT_FOUND')
    return schedule
  },

  async createSchedule(schoolId: string, input: CreateExamScheduleInput) {
    const existing = await prisma.examSchedule.findUnique({
      where: { academicYearId_classId_examType: { academicYearId: input.academicYearId, classId: input.classId, examType: input.examType } },
    })
    if (existing) throw new Error('EXAM_SCHEDULE_CONFLICT')

    return prisma.examSchedule.create({
      data: {
        schoolId,
        academicYearId: input.academicYearId,
        classId: input.classId,
        examType: input.examType,
        name: input.name,
        startDate: new Date(input.startDate),
        endDate: new Date(input.endDate),
        resultPublishedAt: input.resultPublishedAt ? new Date(input.resultPublishedAt) : undefined,
        isPublished: input.isPublished ?? false,
      },
      include: {
        class: { select: { id: true, name: true } },
        academicYear: { select: { id: true, name: true, year: true } },
      },
    })
  },

  async updateSchedule(schoolId: string, id: string, input: UpdateExamScheduleInput) {
    const schedule = await prisma.examSchedule.findFirst({ where: { id, schoolId } })
    if (!schedule) throw new Error('EXAM_SCHEDULE_NOT_FOUND')

    return prisma.examSchedule.update({
      where: { id },
      data: {
        ...(input.name && { name: input.name }),
        ...(input.startDate && { startDate: new Date(input.startDate) }),
        ...(input.endDate && { endDate: new Date(input.endDate) }),
        ...(input.resultPublishedAt !== undefined && { resultPublishedAt: input.resultPublishedAt ? new Date(input.resultPublishedAt) : null }),
        ...(input.isPublished !== undefined && { isPublished: input.isPublished }),
      },
      include: {
        class: { select: { id: true, name: true } },
        academicYear: { select: { id: true, name: true, year: true } },
      },
    })
  },

  async deleteSchedule(schoolId: string, id: string) {
    const schedule = await prisma.examSchedule.findFirst({ where: { id, schoolId } })
    if (!schedule) throw new Error('EXAM_SCHEDULE_NOT_FOUND')
    await prisma.examSchedule.delete({ where: { id } })
  },

  async publishSchedule(schoolId: string, id: string, isPublished: boolean) {
    const schedule = await prisma.examSchedule.findFirst({ where: { id, schoolId } })
    if (!schedule) throw new Error('EXAM_SCHEDULE_NOT_FOUND')
    return prisma.examSchedule.update({
      where: { id },
      data: { isPublished, resultPublishedAt: isPublished ? (schedule.resultPublishedAt ?? new Date()) : schedule.resultPublishedAt },
    })
  },

  // ── Results ────────────────────────────────────────────────

  async listResults(schoolId: string, examScheduleId: string, query: ListResultsQuery) {
    const schedule = await prisma.examSchedule.findFirst({ where: { id: examScheduleId, schoolId } })
    if (!schedule) throw new Error('EXAM_SCHEDULE_NOT_FOUND')

    const where: any = { examScheduleId }
    if (query.sectionId) where.sectionId = query.sectionId
    if (query.subjectId) where.subjectId = query.subjectId
    if (query.studentId) where.studentId = query.studentId

    return prisma.examResult.findMany({
      where,
      select: {
        id: true, examScheduleId: true, studentId: true, sectionId: true, subjectId: true,
        theoryMarks: true, practicalMarks: true, marksObtained: true,
        grade: true, gpa: true, isAbsent: true, isPracticalAbsent: true, teacherComment: true,
        student: { select: { id: true, name: true, studentId: true } },
        subject: { select: { id: true, name: true, code: true } },
        section: { select: { id: true, name: true } },
      },
      orderBy: [{ subject: { name: 'asc' } }, { student: { name: 'asc' } }],
    })
  },

  async bulkUpsertResults(schoolId: string, examScheduleId: string, input: BulkUpsertResultsInput) {
    const schedule = await prisma.examSchedule.findFirst({ where: { id: examScheduleId, schoolId } })
    if (!schedule) throw new Error('EXAM_SCHEDULE_NOT_FOUND')

    const ops = input.results.map((r) => {
      const derived = r.isAbsent ? { grade: 'F', gpa: 0 } : calcGrade(Number(r.marksObtained))
      return prisma.examResult.upsert({
        where: { examScheduleId_studentId_subjectId: { examScheduleId, studentId: r.studentId, subjectId: r.subjectId } },
        create: {
          examScheduleId, studentId: r.studentId, sectionId: r.sectionId, subjectId: r.subjectId,
          theoryMarks: r.theoryMarks, practicalMarks: r.practicalMarks,
          marksObtained: r.marksObtained,
          grade: r.grade ?? derived.grade, gpa: r.gpa ?? derived.gpa,
          isAbsent: r.isAbsent ?? false, isPracticalAbsent: r.isPracticalAbsent ?? false,
          teacherComment: r.teacherComment,
        },
        update: {
          theoryMarks: r.theoryMarks, practicalMarks: r.practicalMarks,
          marksObtained: r.marksObtained,
          grade: r.grade ?? derived.grade, gpa: r.gpa ?? derived.gpa,
          isAbsent: r.isAbsent ?? false, isPracticalAbsent: r.isPracticalAbsent ?? false,
          teacherComment: r.teacherComment,
        },
      })
    })

    return prisma.$transaction(ops)
  },

  async getStudentResults(schoolId: string, studentId: string, query: { examScheduleId?: string; academicYearId?: string }) {
    const student = await prisma.student.findFirst({ where: { id: studentId, schoolId } })
    if (!student) throw new Error('STUDENT_NOT_FOUND')

    const where: any = { studentId }
    if (query.examScheduleId) where.examScheduleId = query.examScheduleId
    if (query.academicYearId) where.examSchedule = { academicYearId: query.academicYearId }

    return prisma.examResult.findMany({
      where,
      include: {
        examSchedule: { select: { id: true, name: true, examType: true, startDate: true } },
        subject: { select: { id: true, name: true, code: true } },
      },
      orderBy: [{ examSchedule: { startDate: 'desc' } }, { subject: { name: 'asc' } }],
    })
  },
}
