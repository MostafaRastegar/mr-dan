/**
 * Counselor snapshot: one typed, read-only view of a student's recorded data.
 *
 * The ownership rail runs before any read: the counselor of record
 * (`plan:write` + `owner.counselorId === actor.id`) or a `supervise:read`
 * holder (admin, read-only). Every block is student-scoped, and a failed block
 * reports `status: "failed"` so the page shows an honest error, never an
 * empty list that hides the failure (PF-2).
 */

import { hasCapability } from "@/modules/advising/domain/capabilities";
import { shiftDayKey } from "@/modules/advising/domain/day-key";
import { ForbiddenError } from "@/modules/advising/domain/errors";
import type {
  ExamSubjectResultRow,
  SchoolGradeRow,
} from "@/modules/advising/domain/models";
import type {
  ChapterRepositoryPort,
  ExamEntryRepositoryPort,
  SchoolGradeRepositoryPort,
  UserRepositoryPort,
  WeeklyGoalRepositoryPort,
} from "@/modules/advising/domain/ports";
import { currentWeekKey } from "@/modules/advising/application/weekly-goal";
import type { Actor } from "@/modules/advising/application/planning-access";

const WEEKLY_WINDOW = 12;

export type SnapshotBlock<T> =
  | { status: "ok"; data: T }
  | { status: "failed" };

export type SnapshotExamRow = ExamSubjectResultRow & {
  /** Stable table key: `${subject}|${volume ?? "all"}`. */
  key: string;
  /** Resolved chapter `title`, or the raw id when the chapter is gone. */
  weakChapters: { id: string; title: string }[];
};

export type SnapshotExam = {
  examId: string;
  examLabel: string;
  examDate: Date | null;
  taraz: number;
  note: string | null;
  rows: SnapshotExamRow[];
};

export type SnapshotTermGrades = { term: string; rows: SchoolGradeRow[] };

export type SnapshotWeekRow = {
  weekKey: string;
  testsDone: number;
  loggedBlocks: number;
};

export interface StudentSnapshotView {
  /** True only for the counselor of record; admin supervision stays read-only. */
  canWrite: boolean;
  goalType: string | null;
  exams: SnapshotBlock<SnapshotExam[]>;
  grades: SnapshotBlock<SnapshotTermGrades[]>;
  weeklyHistory: SnapshotBlock<SnapshotWeekRow[]>;
}

async function block<T>(read: () => Promise<T>): Promise<SnapshotBlock<T>> {
  try {
    return { status: "ok", data: await read() };
  } catch {
    return { status: "failed" };
  }
}

/** Newest `examDate` first; a legacy exam (`examDate: null`) sorts last. */
function byExamDateDesc(a: SnapshotExam, b: SnapshotExam): number {
  return (b.examDate?.getTime() ?? -Infinity) - (a.examDate?.getTime() ?? -Infinity);
}

function groupByTerm(rows: readonly SchoolGradeRow[]): SnapshotTermGrades[] {
  const byTerm = new Map<string, SchoolGradeRow[]>();
  for (const row of rows) {
    byTerm.set(row.term, [...(byTerm.get(row.term) ?? []), row]);
  }
  const latest = (group: SchoolGradeRow[]) =>
    Math.max(...group.map((row) => row.updatedAt.getTime()));
  return [...byTerm.entries()]
    .map(([term, termRows]) => ({ term, rows: termRows }))
    .sort((a, b) => latest(b.rows) - latest(a.rows));
}

export class GetStudentSnapshotUseCase {
  constructor(
    private readonly users: Pick<UserRepositoryPort, "findById">,
    private readonly exams: Pick<ExamEntryRepositoryPort, "listResultsWithRows">,
    private readonly grades: Pick<SchoolGradeRepositoryPort, "getForStudent">,
    private readonly weekly: Pick<WeeklyGoalRepositoryPort, "listInRange">,
    private readonly chapters: Pick<ChapterRepositoryPort, "findByIds">,
  ) {}

  async execute(input: {
    actor: Actor;
    studentId: string;
  }): Promise<StudentSnapshotView> {
    const owner = await this.users.findById(input.studentId);
    if (!owner || owner.role !== "student") throw new ForbiddenError();

    const canWrite =
      hasCapability(input.actor.role, "plan:write") &&
      owner.counselorId === input.actor.id;
    const canSupervise = hasCapability(input.actor.role, "supervise:read");
    if (!canWrite && !canSupervise) throw new ForbiddenError();

    const [exams, grades, weeklyHistory] = await Promise.all([
      block(() => this.readExams(input.studentId)),
      block(async () =>
        groupByTerm((await this.grades.getForStudent(input.studentId)).rows),
      ),
      block(() => this.readWeekly(input.studentId)),
    ]);

    return {
      canWrite,
      goalType: owner.goalType,
      exams,
      grades,
      weeklyHistory,
    };
  }

  private async readExams(studentId: string): Promise<SnapshotExam[]> {
    const details = await this.exams.listResultsWithRows(studentId);
    const ids = [
      ...new Set(
        details.flatMap((detail) =>
          detail.rows.flatMap((row) => row.weakChapterIds),
        ),
      ),
    ];
    const chapters = ids.length > 0 ? await this.chapters.findByIds(ids) : [];
    const titleById = new Map(chapters.map((chapter) => [chapter.id, chapter.title]));

    return details
      .map((detail) => ({
        examId: detail.examId,
        examLabel: detail.examLabel,
        examDate: detail.examDate,
        taraz: detail.taraz,
        note: detail.note,
        rows: detail.rows.map((row) => ({
          ...row,
          key: `${row.subject}|${row.volume ?? "all"}`,
          weakChapters: row.weakChapterIds.map((id) => ({
            id,
            title: titleById.get(id) ?? id,
          })),
        })),
      }))
      .sort(byExamDateDesc);
  }

  private async readWeekly(studentId: string): Promise<SnapshotWeekRow[]> {
    const toWeekKey = currentWeekKey();
    const fromWeekKey = shiftDayKey(toWeekKey, -7 * (WEEKLY_WINDOW - 1));
    const rows = await this.weekly.listInRange(studentId, fromWeekKey, toWeekKey);
    return rows
      .filter((row) => row.weekKey >= fromWeekKey && row.weekKey <= toWeekKey)
      .sort((a, b) => (a.weekKey < b.weekKey ? 1 : a.weekKey > b.weekKey ? -1 : 0))
      .slice(0, WEEKLY_WINDOW)
      .map((row) => ({
        weekKey: row.weekKey,
        testsDone: row.testsDone,
        loggedBlocks: row.completedBlocks.length,
      }));
  }
}
