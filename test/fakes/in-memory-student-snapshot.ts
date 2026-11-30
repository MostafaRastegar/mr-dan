/**
 * In-memory snapshot store for the `UI_MOCK=1` branch (UI gate only).
 *
 * One store behind the exam/grade/weekly read ports. Rows are keyed by
 * `studentId`, so a view can never mix two students. `demo` lazily seeds
 * fixtures for the requested student (the composition root uses it); unit
 * tests seed explicitly and leave `demo` off.
 */

import { iranDayKey, shiftDayKey, weekStartKey } from "@/modules/advising/domain/day-key";
import type {
  ExamResultDetail,
  SchoolGradeRow,
  WeeklyGoal,
} from "@/modules/advising/domain/models";
import type {
  ExamEntryRepositoryPort,
  SchoolGradeRepositoryPort,
  WeeklyGoalRepositoryPort,
} from "@/modules/advising/domain/ports";

type GradeBundle = { goalType: string | null; rows: SchoolGradeRow[] };

export interface SnapshotSeed {
  exams?: ExamResultDetail[];
  grades?: GradeBundle;
  weeks?: WeeklyGoal[];
}

export class InMemoryStudentSnapshot
  implements
    Pick<ExamEntryRepositoryPort, "listResultsWithRows">,
    Pick<SchoolGradeRepositoryPort, "getForStudent">,
    Pick<WeeklyGoalRepositoryPort, "listInRange">
{
  private readonly exams = new Map<string, ExamResultDetail[]>();
  private readonly grades = new Map<string, GradeBundle>();
  private readonly weeks = new Map<string, WeeklyGoal[]>();
  private readonly demoSeeded = new Set<string>();
  private readonly demo: boolean;
  private readonly failExams: boolean;

  constructor(options: { demo?: boolean; failExams?: boolean } = {}) {
    this.demo = options.demo ?? false;
    this.failExams = options.failExams ?? false;
  }

  seed(studentId: string, input: SnapshotSeed): void {
    if (input.exams) this.exams.set(studentId, input.exams);
    if (input.grades) this.grades.set(studentId, input.grades);
    if (input.weeks) this.weeks.set(studentId, input.weeks);
  }

  async listResultsWithRows(studentId: string): Promise<ExamResultDetail[]> {
    if (this.failExams) throw new Error("mock: exam history read failed");
    this.ensureDemo(studentId);
    return this.exams.get(studentId) ?? [];
  }

  async getForStudent(studentId: string): Promise<GradeBundle> {
    this.ensureDemo(studentId);
    return this.grades.get(studentId) ?? { goalType: null, rows: [] };
  }

  async listInRange(
    studentId: string,
    fromWeekKey: string,
    toWeekKey: string,
  ): Promise<WeeklyGoal[]> {
    this.ensureDemo(studentId);
    return (this.weeks.get(studentId) ?? []).filter(
      (row) => row.weekKey >= fromWeekKey && row.weekKey <= toWeekKey,
    );
  }

  /** Dev-only fixtures; keyed to the real student id so scoping still holds. */
  private ensureDemo(studentId: string): void {
    if (!this.demo || this.demoSeeded.has(studentId)) return;
    this.demoSeeded.add(studentId);
    this.exams.set(studentId, demoExams());
    this.grades.set(studentId, demoGrades(studentId));
    this.weeks.set(studentId, demoWeeks(studentId));
  }
}

function demoExams(): ExamResultDetail[] {
  return [
    {
      examId: "demo-exam-1",
      examLabel: "قلم‌چی ۱۲ تجربی — ۲۹ آبان ۱۴۰۵",
      examDate: new Date("2026-11-20T00:00:00.000Z"),
      taraz: 6120,
      subjectCount: 2,
      updatedAt: new Date("2026-11-21T00:00:00.000Z"),
      note: "سرعت در درس شیمی هنوز پایین است.",
      rows: [
        {
          subject: "zist",
          volume: 3,
          percent: 74,
          wrongCount: 12,
          totalCount: 50,
          blankCount: 1,
          timeStatus: "high",
          errorType: "conceptual",
          weakChapterIds: ["zist-12-1", "retired-chapter-x"],
        },
        {
          subject: "shimi",
          volume: 2,
          percent: 58,
          wrongCount: 18,
          totalCount: 45,
          blankCount: 3,
          timeStatus: "ok",
          errorType: "calculation",
          weakChapterIds: ["shimi-12-1"],
        },
      ],
    },
    {
      examId: "demo-exam-2",
      examLabel: "قلم‌چی ۱۲ تجربی — ۱ آبان ۱۴۰۵",
      examDate: new Date("2026-10-23T00:00:00.000Z"),
      taraz: 5880,
      subjectCount: 1,
      updatedAt: new Date("2026-10-24T00:00:00.000Z"),
      note: null,
      rows: [
        {
          subject: "zist",
          volume: 2,
          percent: 66,
          wrongCount: 15,
          totalCount: 45,
          blankCount: 2,
          timeStatus: "ok",
          errorType: "carelessness",
          weakChapterIds: ["zist-11-1"],
        },
      ],
    },
  ];
}

function demoGrades(studentId: string): GradeBundle {
  const rows: SchoolGradeRow[] = [
    ["نوبت اول ۱۴۰۵–۱۴۰۶", "zist", 18.5],
    ["نوبت اول ۱۴۰۵–۱۴۰۶", "shimi", 16],
    ["نوبت اول ۱۴۰۵–۱۴۰۶", "fizik", 17.25],
    ["نوبت دوم ۱۴۰۵–۱۴۰۶", "zist", 19],
    ["نوبت دوم ۱۴۰۵–۱۴۰۶", "shimi", 17.5],
  ].map(([term, subject, score], index) => ({
    id: `${studentId}:${term}:${subject}`,
    term: String(term),
    subject: String(subject),
    score: Number(score),
    maxScore: 20,
    updatedAt: new Date(2026, 9, index + 1),
  }));
  return { goalType: "termim", rows };
}

function demoWeeks(studentId: string): WeeklyGoal[] {
  const current = weekStartKey(iranDayKey(new Date()));
  return [0, 1, 2].map((offset) => {
    const weekKey = shiftDayKey(current, -7 * offset);
    return {
      id: `${studentId}:${weekKey}`,
      studentId,
      weekKey,
      testsDone: 140 - offset * 25,
      completedBlocks: Array.from({ length: 4 - offset }, (_, i) => `block-${i}`),
      createdAt: new Date(2026, 10, 1),
      updatedAt: new Date(2026, 10, 1),
    };
  });
}
