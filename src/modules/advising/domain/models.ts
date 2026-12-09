/**
 * Advising domain models.
 *
 * No external imports: this file is the product vocabulary shared by use cases,
 * ports and adapters. Persian option lists are frozen tuples so the UI and zod
 * schemas derive from one place.
 */

import type { MealSlot } from "./energy";

export type {
  ActivityLevel,
  CompletePhysicalProfile,
  DietGoal,
  Gender,
  PhysicalProfile,
  PhysicalProfilePatch,
} from "./energy";

export type Role = "student" | "counselor" | "admin" | "operator";

/** Pure role parsing: `"admin"→admin`, `"operator"→operator`, `"counselor"→counselor`, anything else → `"student"` (default deny). */
export function toRole(value: string): Role {
  if (value === "admin") return "admin";
  if (value === "operator") return "operator";
  if (value === "counselor") return "counselor";
  return "student";
}

/** Shared numeric limits for advising forms (minutes unless noted otherwise). */
export const TARAZ_MIN = 0;
export const TARAZ_MAX = 10000;
export const OTHER_OCCUPIED_MAX = 720; // 12h non-school per weekday
export const HOMEWORK_AVERAGE_MAX = 720;
export const NOTE_MAX = 200;
export const CHAPTERS_MAX_PER_ENTRY = 10;
export const COURSE_WEEKLY_HOURS_MAX = 30;

/** Student goal; the ترمیم grades surface opens only for `termim`/`both`. */
export const GOAL_TYPES = ["konkur", "termim", "both"] as const;
export type GoalType = (typeof GOAL_TYPES)[number];

export const GOAL_LABELS: Record<GoalType, string> = {
  konkur: "کنکور",
  termim: "ترمیم",
  both: "کنکور و ترمیم",
};

function isGoalType(value: string | null): value is GoalType {
  return value !== null && (GOAL_TYPES as readonly string[]).includes(value);
}

/** Persian label for a stored goal; unknown rows fall back to their raw value. */
export function goalLabel(goalType: string | null): string {
  return isGoalType(goalType)
    ? GOAL_LABELS[goalType]
    : (goalType ?? "تعیین نشده");
}

export function gradesEnabled(goalType: string | null): boolean {
  return goalType === "termim" || goalType === "both";
}

export interface UserAccount {
  id: string;
  username: string;
  email: string | null;
  role: Role;
  fullName: string;
  grade: string | null;
  fieldOfStudy: string | null;
  schoolName: string | null;
  groupId: string | null;
  counselorId: string | null;
  sleepMinutes: number | null;
  wakeMinutes: number | null;
  schoolMode: string | null;
  goalType: string | null;
  needId: string | null;
  takesMockExams: boolean | null;
  otherOccupiedMinutes: number[] | null;
  homeworkAverageMinutes: number | null;
  createdAt: Date;
  /** Set once the last onboarding section is complete; null while pending. */
  onboardedAt?: string | null;
}

export interface ProfileView extends UserAccount {
  groupName: string | null;
  counselorName: string | null;
}

export interface StudentSummary {
  id: string;
  username: string;
  fullName: string;
  grade: string | null;
  fieldOfStudy: string | null;
  schoolName: string | null;
  groupId: string | null;
  groupName: string | null;
  counselorId: string | null;
}

export interface FieldRow {
  id: string;
  label: string;
  active: boolean;
  sortOrder: number;
}

export interface GradeRow {
  id: string;
  label: string;
  active: boolean;
  sortOrder: number;
}

export interface SubjectRow {
  id: string;
  slug: string;
  label: string;
  fieldLabels: string[];
  gradeLabels: string[];
  active: boolean;
  sortOrder: number;
}

export interface BookRow {
  id: string;
  slug: string;
  title: string;
  author: string;
  fieldLabel: string | null;
  codes: string[];
  active: boolean;
  sortOrder: number;
}

export interface AdminUserRow {
  id: string;
  username: string;
  fullName: string;
  email: string | null;
  role: Role;
  counselorId: string | null;
  counselorUsername: string | null;
  createdAt: string;
  /** Student onboarding timestamp; null/undefined means not onboarded. */
  onboardedAt?: string | null;
}

export interface AdminCounselorOption {
  id: string;
  username: string;
  fullName: string;
}

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface GroupSummary {
  id: string;
  name: string;
  description: string | null;
  targetGrade: string | null;
  targetField: string | null;
  color: string;
  counselorId: string;
  studentCount: number;
}

export interface SessionRecord {
  id: string;
  userId: string;
  expiresAt: Date;
}

export interface NewUser {
  username: string;
  email: string | null;
  role: Role;
  fullName: string;
  grade: string | null;
  fieldOfStudy: string | null;
  schoolName: string | null;
  groupId: string | null;
  counselorId: string | null;
}

export interface ProfilePatch {
  fullName?: string;
  email?: string | null;
  grade?: string | null;
  fieldOfStudy?: string | null;
  schoolName?: string | null;
  sleepMinutes?: number | null;
  wakeMinutes?: number | null;
  schoolMode?: string | null;
  goalType?: string | null;
  needId?: string | null;
  takesMockExams?: boolean | null;
  otherOccupiedMinutes?: number[] | null;
  homeworkAverageMinutes?: number | null;
}

export interface NewGroup {
  counselorId: string;
  name: string;
  description: string | null;
  targetGrade: string | null;
  targetField: string | null;
  color?: string;
}

/** 0 = شنبه … 6 = جمعه (Persian week). */
export const DAYS_OF_WEEK: readonly { day: number; label: string }[] = [
  { day: 0, label: "شنبه" },
  { day: 1, label: "یکشنبه" },
  { day: 2, label: "دوشنبه" },
  { day: 3, label: "سه‌شنبه" },
  { day: 4, label: "چهارشنبه" },
  { day: 5, label: "پنج‌شنبه" },
  { day: 6, label: "جمعه" },
] as const;

export type DayOfWeek = (typeof DAYS_OF_WEEK)[number]["day"];

/** 3 = high, 2 = medium, 1 = low. Postgres orders ints, text would need in-memory sort. */
export const HOMEWORK_PRIORITIES = { low: 1, medium: 2, high: 3 } as const;

export type HomeworkPriority = keyof typeof HOMEWORK_PRIORITIES;

/** Rank used for ordering: higher = more important. */
export const HOMEWORK_PRIORITY_RANK: Record<HomeworkPriority, number> = {
  low: 1,
  medium: 2,
  high: 3,
};

/** Inverse of HOMEWORK_PRIORITIES: rank number → label. */
export const HOMEWORK_PRIORITY_LABEL: Record<number, HomeworkPriority> = {
  1: "low",
  2: "medium",
  3: "high",
};

export interface WeeklyScheduleEntry {
  id: string;
  studentId: string;
  dayOfWeek: DayOfWeek;
  startMinute: number;
  endMinute: number;
  subject: string;
  teacher: string | null;
  room: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Chapter {
  id: string;
  subject: string;
  field: string;
  grade: string;
  number: number;
  title: string;
  active: boolean;
}

export interface SchoolProgramEntry {
  id: string;
  studentId: string;
  dayOfWeek: number;
  subject: string;
  minutes: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface StudyPlan {
  id: string;
  studentId: string;
  counselorId: string;
  testsTarget: number;
  entries: StudyPlanEntry[];
  createdAt: Date;
  updatedAt: Date;
}

export interface StudyPlanEntry {
  id: string;
  studentId: string;
  dayOfWeek: number;
  subject: string;
  minutes: number;
  testsTarget: number;
  chapterIds: string[];
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Need {
  id: string;
  code: string;
  label: string;
  active: boolean;
}

/** Admin-managed school-term label (ترم). `SchoolGrade.term` stores the label. */
export interface Term {
  id: string;
  label: string;
  active: boolean;
}

export interface Exam {
  id: string;
  code: string;
  label: string;
  active: boolean;
}

export interface StudentExamResult {
  id: string;
  studentId: string;
  examId: string;
  taraz: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface SupplementaryCourse {
  id: string;
  studentId: string;
  title: string;
  mode: string;
  weeklyMinutes: number | null;
  createdAt: Date;
}

export interface TestRecord {
  id: string;
  studentId: string;
  subject: string;
  weekKey: string;
  count: number;
  updatedAt: Date;
}

export interface NewSchoolProgramEntry {
  studentId: string;
  dayOfWeek: number;
  subject: string;
  minutes: number;
}

export interface NewStudyPlanEntry {
  studentId: string;
  dayOfWeek: number;
  subject: string;
  minutes: number;
  testsTarget: number;
  chapterIds: string[];
  note: string | null;
}

export interface NewSupplementaryCourse {
  studentId: string;
  title: string;
  mode: string;
  weeklyMinutes: number | null;
}

export interface NewScheduleEntry {
  studentId: string;
  dayOfWeek: DayOfWeek;
  startMinute: number;
  endMinute: number;
  subject: string;
  teacher?: string | null;
  room?: string | null;
}

export interface ScheduleEntryPatch {
  dayOfWeek?: DayOfWeek;
  startMinute?: number;
  endMinute?: number;
  subject?: string;
  teacher?: string | null;
  room?: string | null;
}

export interface HomeworkItem {
  id: string;
  studentId: string;
  title: string;
  subject: string | null;
  priority: HomeworkPriority;
  deadline: Date;
  completedAt: Date | null;
  spentMinutes: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewHomework {
  studentId: string;
  title: string;
  subject?: string | null;
  priority: number;
  deadline: Date;
}

export type HomeworkFilter = "all" | "pending" | "done";

export interface FreeTimeBudget {
  id: string;
  studentId: string;
  dayKey: string;
  freeMinutes: number;
}

export interface HomeworkPlanEntry {
  id: string;
  studentId: string;
  dayKey: string;
  homeworkId: string;
  plannedMinutes: number;
}

export interface NewHomeworkPlanEntry {
  studentId: string;
  dayKey: string;
  homeworkId: string;
  plannedMinutes: number;
}

export interface MealPlanItem {
  slot: MealSlot;
  label: string;
  calories: number;
}

export interface MealPlanRecord {
  id: string;
  studentId: string;
  dayKey: string;
  targetCalories: number;
  meals: MealPlanItem[];
  eatenSlots: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface NewMealPlan {
  studentId: string;
  dayKey: string;
  targetCalories: number;
  meals: MealPlanItem[];
}

/** Exam occurrence + karname + school-grade surfaces (UI gate; adapters land in Stage Backend). */
export const EXAM_BUDGET_KINDS = ["budget", "foundation"] as const;
export type ExamBudgetKind = (typeof EXAM_BUDGET_KINDS)[number];

export const EXAM_BUDGET_STATUSES = ["confirmed", "needs_review"] as const;
export type ExamBudgetStatus = (typeof EXAM_BUDGET_STATUSES)[number];

export const EXAM_TIME_STATUSES = ["low", "ok", "high"] as const;
export type ExamTimeStatus = (typeof EXAM_TIME_STATUSES)[number];

export const EXAM_ERROR_TYPES = ["conceptual", "calculation", "carelessness"] as const;
export type ExamErrorType = (typeof EXAM_ERROR_TYPES)[number];

export const WEAK_CHAPTERS_MAX = 3;

export interface ExamOccurrence {
  id: string;
  code: string;
  label: string;
  grade: string | null;
  field: string | null;
  examDate: Date | null;
  publisher: string | null;
  volume: number | null;
}

export interface ExamBudgetRow {
  id: string;
  subject: string;
  volume: number | null;
  kind: ExamBudgetKind;
  topic: string | null;
  pagesFrom: number | null;
  pagesTo: number | null;
  status: ExamBudgetStatus;
  sortOrder: number;
}

export interface ExamBudgetRowInput {
  subject: string;
  volume: number | null;
  kind: ExamBudgetKind;
  topic: string | null;
  pagesFrom: number | null;
  pagesTo: number | null;
  status: ExamBudgetStatus;
}

export interface ExamWeight {
  subject: string;
  weight: number;
}

/** One karname exam's occurrence budgets and subject weights, for the student context. */
export interface ExamContext {
  examId: string;
  budgets: ExamBudgetRow[];
  weights: ExamWeight[];
}

export interface ExamSubjectOption {
  slug: string;
  label: string;
}

export interface ExamSubjectResultRow {
  subject: string;
  volume: number | null;
  percent: number;
  wrongCount: number | null;
  totalCount: number | null;
  blankCount: number | null;
  timeStatus: ExamTimeStatus;
  errorType: ExamErrorType | null;
  weakChapterIds: string[];
}

export interface ExamResultRecord {
  taraz: number;
  note: string | null;
  rows: ExamSubjectResultRow[];
}

export interface ExamChapterOption {
  id: string;
  subject: string;
  grade: string;
  title: string;
}

/** Catalog-fed option lists for the create/edit occurrence forms. */
export interface ExamFormOptions {
  publishers: string[];
  grades: string[];
  fields: string[];
}

export interface ExamEditor {
  exam: ExamOccurrence;
  budgets: ExamBudgetRow[];
  weights: ExamWeight[];
  /** Only subjects applicable to `exam.field`. */
  subjects: ExamSubjectOption[];
  options: ExamFormOptions;
}

export interface ExamEntrySelection {
  exam: ExamOccurrence;
  budgets: ExamBudgetRow[];
  chapters: ExamChapterOption[];
  existing: ExamResultRecord | null;
}

/** One saved karname per `(student, exam)`, for the history table. */
export interface ExamResultSummary {
  examId: string;
  examLabel: string;
  examDate: Date | null;
  taraz: number;
  subjectCount: number;
  updatedAt: Date;
}

/** A karname with its subject rows, for the counselor snapshot history. */
export interface ExamResultDetail extends ExamResultSummary {
  note: string | null;
  rows: ExamSubjectResultRow[];
}

export interface ExamEntryView {
  exams: ExamOccurrence[];
  selected: ExamEntrySelection | null;
  profileIncomplete: boolean;
  subjectLabels: Record<string, string>;
}

export interface SchoolGradeRow {
  id: string;
  term: string;
  subject: string;
  score: number;
  maxScore: number;
  updatedAt: Date;
}

export interface SchoolGradeView {
  goalType: string | null;
  rows: SchoolGradeRow[];
  subjects: ExamSubjectOption[];
  terms: { id: string; label: string }[];
}

export interface WeeklyGoal {
  id: string;
  studentId: string;
  weekKey: string;
  testsDone: number;
  completedBlocks: string[];
  createdAt: Date;
  updatedAt: Date;
}

/** درخواست بازبینی: open → in_review → resolved (resolved is immutable). */
export const REVIEW_REQUEST_STATUSES = ["open", "in_review", "resolved"] as const;
export type ReviewRequestStatus = (typeof REVIEW_REQUEST_STATUSES)[number];

export const REVIEW_REQUEST_STATUS_LABELS: Record<ReviewRequestStatus, string> = {
  open: "باز",
  in_review: "در حال بررسی",
  resolved: "بسته‌شده",
};

export const REVIEW_REQUEST_MESSAGE_MAX = 1000;
export const REVIEW_REQUEST_RESPONSE_MAX = 1000;

export interface PlanReviewRequest {
  id: string;
  studentId: string;
  studentName: string;
  status: ReviewRequestStatus;
  message: string;
  response: string | null;
  handledBy: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Dashboard counts for one scope (own students, or global for admin). */
export interface ReviewRequestStats {
  open: number;
  thisWeek: number;
}

/** ۵.۱۱: one generation attempt, applied or failed. Audit rows are immutable. */
export const PROPOSAL_STATUSES = ["applied", "failed"] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

export interface StudyPlanProposal {
  id: string;
  studentId: string;
  generatedBy: string;
  status: ProposalStatus;
  rawOutput: string;
  failureReason: string | null;
  missingBlocks: string[];
  appliedAt: Date | null;
  createdAt: Date;
}

export interface NewStudyPlanProposal {
  studentId: string;
  generatedBy: string;
  status: ProposalStatus;
  rawOutput: string;
  failureReason: string | null;
  missingBlocks: string[];
  appliedAt: Date | null;
}

/**
 * پشتیبانی: open → (in_review | answered) → closed. `closed` is terminal; the
 * status is written by the same transaction that appends the message, never
 * recomputed by a reader.
 */
export const SUPPORT_TICKET_STATUSES = [
  "open",
  "in_review",
  "answered",
  "closed",
] as const;
export type TicketStatus = (typeof SUPPORT_TICKET_STATUSES)[number];

export const SUPPORT_TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  open: "بدون پاسخ",
  in_review: "در حال بررسی",
  answered: "پاسخ داده‌شده",
  closed: "بسته",
};

export const SUPPORT_TICKET_TITLE_MIN = 5;
export const SUPPORT_TICKET_TITLE_MAX = 120;
export const SUPPORT_TICKET_CONTENT_MAX = 2000;
export const TICKET_CATEGORY_LABEL_MIN = 2;
export const TICKET_CATEGORY_LABEL_MAX = 60;

export interface SupportTicket {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: Role;
  /** The author's own counselor (join-filled); null when they have none. */
  authorCounselorId: string | null;
  authorCounselorName: string | null;
  /** Support assignment: the counselor who answers this ticket. */
  assignedCounselorId: string | null;
  assignedCounselorName: string | null;
  assignedAt: Date | null;
  categoryId: string;
  categoryLabel: string;
  title: string;
  status: TicketStatus;
  handledBy: string | null;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SupportTicketMessage {
  id: string;
  ticketId: string;
  authorId: string;
  authorName: string;
  authorRole: Role;
  content: string;
  createdAt: Date;
}

/** Support-side counts for the dashboard stat cards. */
export interface TicketStats {
  open: number;
  in_review: number;
  answered: number;
  closed: number;
}

/** One row the model proposed; the apply step turns it into a plan entry. */
export interface ProposedEntry {
  dayOfWeek: number;
  /** Catalog slug, never a free-form label. */
  subject: string;
  minutes: number;
  /** Per-session test target the model planned; 0 when it planned none. */
  testsTarget: number;
  /** Persian topic note (`kind — topic، ص صفحات`); null when nothing recorded. */
  note: string | null;
}
