/** @format */

import { Router } from 'express'
import { authenticate, authorize } from '../../middlewares'
import {
  listExamSchedules, getExamSchedule, createExamSchedule,
  updateExamSchedule, deleteExamSchedule, publishExamSchedule,
  listExamResults, bulkUpsertResults, getStudentResults,
} from './controllers'

/**
 * Exam schedule routes — mounted at /schools/:schoolId/exam-schedules
 * Result routes      — mounted at /schools/:schoolId/exam-schedules/:examScheduleId/results
 * Student results    — mounted at /schools/:schoolId/students/:studentId/results
 */

// ── Exam Schedules ─────────────────────────────────────────────

export const examScheduleRouter = Router({ mergeParams: true })

examScheduleRouter.get('/', authenticate, authorize('SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'OFFICE_STAFF', 'STUDENT', 'PARENT', 'GUARDIAN'), listExamSchedules)
examScheduleRouter.get('/:id', authenticate, authorize('SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'OFFICE_STAFF'), getExamSchedule)
examScheduleRouter.post('/', authenticate, authorize('SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL'), createExamSchedule)
examScheduleRouter.patch('/:id', authenticate, authorize('SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL'), updateExamSchedule)
examScheduleRouter.delete('/:id', authenticate, authorize('SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL'), deleteExamSchedule)
examScheduleRouter.patch('/:id/publish', authenticate, authorize('SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL'), publishExamSchedule)

// ── Exam Results ───────────────────────────────────────────────

export const examResultRouter = Router({ mergeParams: true })

examResultRouter.get('/', authenticate, authorize('SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'OFFICE_STAFF', 'STUDENT', 'PARENT', 'GUARDIAN'), listExamResults)
examResultRouter.post('/bulk', authenticate, authorize('SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER'), bulkUpsertResults)

// ── Student Results ────────────────────────────────────────────

export const studentResultRouter = Router({ mergeParams: true })

studentResultRouter.get('/', authenticate, authorize('SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'OFFICE_STAFF', 'STUDENT', 'PARENT', 'GUARDIAN'), getStudentResults)
