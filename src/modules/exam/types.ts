/** @format */

import { ExamType } from '../../generated/prisma/enums'

export interface CreateExamScheduleInput {
  academicYearId: string
  classId: string
  examType: ExamType
  name: string
  startDate: string
  endDate: string
  resultPublishedAt?: string
  isPublished?: boolean
}

export interface UpdateExamScheduleInput extends Partial<CreateExamScheduleInput> {}

export interface ListExamSchedulesQuery {
  classId?: string
  academicYearId?: string
  examType?: ExamType
  isPublished?: boolean
}

export interface UpsertResultInput {
  studentId: string
  sectionId: string
  subjectId: string
  theoryMarks?: number
  practicalMarks?: number
  marksObtained: number
  grade?: string
  gpa?: number
  isAbsent?: boolean
  isPracticalAbsent?: boolean
  teacherComment?: string
}

export interface BulkUpsertResultsInput {
  results: UpsertResultInput[]
}

export interface ListResultsQuery {
  sectionId?: string
  subjectId?: string
  studentId?: string
}
