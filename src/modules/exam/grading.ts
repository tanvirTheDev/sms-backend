/** @format */

import { GradeResult } from "./types";

/**
 * Bangladesh GPA-5 grading scale — used for SSC, HSC, and most
 * secondary/higher-secondary level exams (GradingSystem.GPA_5).
 *
 * Percentage is calculated as (marksObtained / fullMarks) * 100.
 */
const GPA_5_SCALE: { min: number; grade: string; gpa: number }[] = [
    { min: 80, grade: "A+", gpa: 5.0 },
    { min: 70, grade: "A", gpa: 4.0 },
    { min: 60, grade: "A-", gpa: 3.5 },
    { min: 50, grade: "B", gpa: 3.0 },
    { min: 40, grade: "C", gpa: 2.0 },
    { min: 33, grade: "D", gpa: 1.0 },
    { min: 0, grade: "F", gpa: 0.0 },
];

/**
 * Calculates grade + GPA from marks obtained out of full marks,
 * using the Bangladesh GPA-5 scale.
 *
 * Returns F / 0.0 automatically when isAbsent is true, or when
 * marksObtained is below the subject's passMarks (BD rule: failing
 * the pass mark threshold means F regardless of percentage band).
 */
export function calculateGrade(
    marksObtained: number,
    fullMarks: number,
    passMarks: number,
    isAbsent: boolean = false,
): GradeResult {
    if (isAbsent) {
        return { grade: "Absent", gpa: 0.0 };
    }

    if (marksObtained < passMarks) {
        return { grade: "F", gpa: 0.0 };
    }

    const percentage = (marksObtained / fullMarks) * 100;

    for (const band of GPA_5_SCALE) {
        if (percentage >= band.min) {
            return { grade: band.grade, gpa: band.gpa };
        }
    }

    return { grade: "F", gpa: 0.0 };
}
