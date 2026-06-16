/** @format */

import { Request, Response } from 'express'
import { examService } from './services'

function handleError(res: Response, err: any) {
  const notFound = new Set(['EXAM_SCHEDULE_NOT_FOUND', 'STUDENT_NOT_FOUND'])
  const conflict = new Set(['EXAM_SCHEDULE_CONFLICT'])
  if (notFound.has(err.message)) return void res.status(404).json({ success: false, message: err.message })
  if (conflict.has(err.message)) return void res.status(409).json({ success: false, message: err.message })
  console.error(err)
  res.status(500).json({ success: false, message: 'Internal server error' })
}

// ── Schedules ──────────────────────────────────────────────────

export async function listExamSchedules(req: Request, res: Response) {
  try {
    const { schoolId } = req.params
    const { classId, academicYearId, examType, isPublished } = req.query as any
    const data = await examService.listSchedules(schoolId, {
      classId, academicYearId, examType,
      isPublished: isPublished !== undefined ? isPublished === 'true' : undefined,
    })
    res.json({ success: true, data })
  } catch (err) { handleError(res, err) }
}

export async function getExamSchedule(req: Request, res: Response) {
  try {
    const data = await examService.getSchedule(req.params.schoolId, req.params.id)
    res.json({ success: true, data })
  } catch (err) { handleError(res, err) }
}

export async function createExamSchedule(req: Request, res: Response) {
  try {
    const data = await examService.createSchedule(req.params.schoolId, req.body)
    res.status(201).json({ success: true, data })
  } catch (err) { handleError(res, err) }
}

export async function updateExamSchedule(req: Request, res: Response) {
  try {
    const data = await examService.updateSchedule(req.params.schoolId, req.params.id, req.body)
    res.json({ success: true, data })
  } catch (err) { handleError(res, err) }
}

export async function deleteExamSchedule(req: Request, res: Response) {
  try {
    await examService.deleteSchedule(req.params.schoolId, req.params.id)
    res.json({ success: true, message: 'Exam schedule deleted' })
  } catch (err) { handleError(res, err) }
}

export async function publishExamSchedule(req: Request, res: Response) {
  try {
    const data = await examService.publishSchedule(req.params.schoolId, req.params.id, req.body.isPublished ?? true)
    res.json({ success: true, data })
  } catch (err) { handleError(res, err) }
}

// ── Results ────────────────────────────────────────────────────

export async function listExamResults(req: Request, res: Response) {
  try {
    const { schoolId, examId } = req.params
    const { sectionId, subjectId, studentId } = req.query as any
    const data = await examService.listResults(schoolId, examId, { sectionId, subjectId, studentId })
    res.json({ success: true, data })
  } catch (err) { handleError(res, err) }
}

export async function bulkUpsertResults(req: Request, res: Response) {
  try {
    const { schoolId, examId } = req.params
    const data = await examService.bulkUpsertResults(schoolId, examId, req.body)
    res.json({ success: true, data })
  } catch (err) { handleError(res, err) }
}

export async function publishExamResults(req: Request, res: Response) {
  try {
    const data = await examService.publishSchedule(req.params.schoolId, req.params.examId, req.body.isPublished ?? true)
    res.json({ success: true, data })
  } catch (err) { handleError(res, err) }
}

export async function getStudentResults(req: Request, res: Response) {
  try {
    const { schoolId, studentId } = req.params
    const { examScheduleId, academicYearId } = req.query as any
    const data = await examService.getStudentResults(schoolId, studentId, { examScheduleId, academicYearId })
    res.json({ success: true, data })
  } catch (err) { handleError(res, err) }
}

export const getStudentResultCard = getStudentResults
