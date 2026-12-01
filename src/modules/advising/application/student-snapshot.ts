/**
 * Compatibility re-export for the 5.7 student-detail view components.
 *
 * The reading lives in `student-context.ts` now; these are the same types, kept
 * at the old path so the signed-off views need no edit in this phase.
 */

export type {
  SnapshotBlock,
  SnapshotExam,
  SnapshotExamRow,
  SnapshotTermGrades,
  SnapshotWeekRow,
  StudentSnapshotView,
} from "./student-context";
