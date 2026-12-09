/**
 * Advising domain ports.
 *
 * Use cases depend only on these interfaces. Adapters live in
 * `infrastructure/` and are wired in `src/server/container.ts`.
 */

import type {
  AdminCounselorOption,
  AdminUserRow,
  BookRow,
  Chapter,
  Exam,
  ExamBudgetRow,
  ExamBudgetRowInput,
  ExamContext,
  ExamOccurrence,
  ExamResultDetail,
  ExamResultRecord,
  ExamResultSummary,
  ExamSubjectResultRow,
  ExamWeight,
  FieldRow,
  FreeTimeBudget,
  GradeRow,
  GroupSummary,
  HomeworkFilter,
  HomeworkItem,
  HomeworkPlanEntry,
  MealPlanRecord,
  Need,
  NewGroup,
  NewMealPlan,
  NewSchoolProgramEntry,
  NewStudyPlanEntry,
  NewSupplementaryCourse,
  NewUser,
  NewHomework,
  NewScheduleEntry,
  Page,
  PhysicalProfile,
  PhysicalProfilePatch,
  NewStudyPlanProposal,
  PlanReviewRequest,
  ProfilePatch,
  ProfileView,
  ReviewRequestStats,
  ReviewRequestStatus,
  StudyPlanProposal,
  Role,
  SchoolGradeRow,
  SchoolProgramEntry,
  ScheduleEntryPatch,
  SessionRecord,
  StudentExamResult,
  StudentSummary,
  StudyPlan,
  StudyPlanEntry,
  SubjectRow,
  SupplementaryCourse,
  SupportTicket,
  SupportTicketMessage,
  Term,
  TicketStats,
  TicketStatus,
  UserAccount,
  WeeklyGoal,
  WeeklyScheduleEntry,
} from "./models";

export interface UserRepositoryPort {
  findCredentialsByUsername(
    username: string,
  ): Promise<{ user: UserAccount; passwordHash: string } | null>;
  findByEmail(email: string): Promise<UserAccount | null>;
  findById(id: string): Promise<UserAccount | null>;
  findProfileById(id: string): Promise<ProfileView | null>;
  create(input: NewUser & { passwordHash: string }): Promise<UserAccount>;
  updateProfile(id: string, patch: ProfilePatch): Promise<UserAccount>;
  updatePassword(id: string, passwordHash: string): Promise<void>;
  /** Sets `onboardedAt` only while it is null; returns whether it wrote. */
  markOnboardedOnce(id: string): Promise<boolean>;
  listAssignableStudents(counselorId: string): Promise<StudentSummary[]>;
  listStudentsPaged(
    scope: "mine" | "unassigned",
    counselorId: string,
    page: number,
    pageSize: number,
    q?: string,
  ): Promise<Page<StudentSummary>>;
  assignToGroup(input: {
    studentId: string;
    groupId: string | null;
    counselorId?: string;
  }): Promise<void>;
  findPhysicalProfile(id: string): Promise<PhysicalProfile | null>;
  updatePhysicalProfile(id: string, patch: PhysicalProfilePatch): Promise<PhysicalProfile>;
}

export interface SessionRepositoryPort {
  create(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void>;
  findByTokenHash(tokenHash: string): Promise<SessionRecord | null>;
  deleteByTokenHash(tokenHash: string): Promise<void>;
  deleteManyByUserId(userId: string, exceptTokenHash?: string): Promise<void>;
}

export interface GroupRepositoryPort {
  create(input: NewGroup): Promise<GroupSummary>;
  findById(id: string): Promise<GroupSummary | null>;
  listByCounselor(counselorId: string): Promise<GroupSummary[]>;
}

export interface AuthCryptoPort {
  hashPassword(plain: string): Promise<string>;
  verifyPassword(plain: string, stored: string): Promise<boolean>;
  generateToken(): string;
  hashToken(token: string): string;
}

export interface ScheduleRepositoryPort {
  listByStudent(studentId: string): Promise<WeeklyScheduleEntry[]>;
  findById(id: string): Promise<WeeklyScheduleEntry | null>;
  create(input: NewScheduleEntry): Promise<WeeklyScheduleEntry>;
  update(id: string, patch: ScheduleEntryPatch): Promise<WeeklyScheduleEntry>;
  delete(id: string): Promise<void>;
}

export interface HomeworkRepositoryPort {
  listByStudent(studentId: string, filter: HomeworkFilter): Promise<HomeworkItem[]>;
  listByStudentPaged(
    studentId: string,
    filter: HomeworkFilter,
    page: number,
    pageSize: number,
  ): Promise<Page<HomeworkItem>>;
  findById(id: string): Promise<HomeworkItem | null>;
  create(input: NewHomework): Promise<HomeworkItem>;
  setCompletion(id: string, input: { completedAt: Date | null; spentMinutes: number | null }): Promise<HomeworkItem>;
  delete(id: string): Promise<void>;
}

export type UpsertWithinUsedResult =
  | { ok: true; budget: FreeTimeBudget }
  | { ok: false; usedMinutes: number };

export type UpsertWithinCapacityResult =
  | { ok: true; entry: HomeworkPlanEntry }
  | { ok: false; freeMinutes: number | null; usedMinutes: number };

export interface FreeTimeBudgetRepositoryPort {
  findByDay(studentId: string, dayKey: string): Promise<FreeTimeBudget | null>;
  listInRange(studentId: string, fromKey: string, toKey: string): Promise<FreeTimeBudget[]>;
  /** `usedMinutes` is the day's planned total; `allows` decides whether the write may proceed. */
  upsertWithinUsed(input: {
    studentId: string;
    dayKey: string;
    freeMinutes: number;
    allows: (usedMinutes: number) => boolean;
  }): Promise<UpsertWithinUsedResult>;
}

export interface HomeworkPlanRepositoryPort {
  listByDay(studentId: string, dayKey: string): Promise<HomeworkPlanEntry[]>;
  listByStudentInRange(
    studentId: string,
    fromKey: string,
    toKey: string,
  ): Promise<HomeworkPlanEntry[]>;
  findByHomeworkAndDay(homeworkId: string, dayKey: string): Promise<HomeworkPlanEntry | null>;
  /** `usedMinutes` excludes the row being upserted; `allows` decides whether the write may proceed. */
  upsertWithinCapacity(input: {
    studentId: string;
    homeworkId: string;
    dayKey: string;
    plannedMinutes: number;
    allows: (current: { freeMinutes: number | null; usedMinutes: number }) => boolean;
  }): Promise<UpsertWithinCapacityResult>;
  /** Student-scoped so an id from another student can never be deleted. */
  delete(input: { id: string; studentId: string }): Promise<void>;
}

export interface MealPlanRepositoryPort {
  findByDay(studentId: string, dayKey: string): Promise<MealPlanRecord | null>;
  upsert(input: NewMealPlan): Promise<MealPlanRecord>;
  setEatenSlots(
    studentId: string,
    dayKey: string,
    slots: readonly string[],
  ): Promise<MealPlanRecord>;
}

export interface WeeklyGoalRepositoryPort {
  findByKey(
    studentId: string,
    weekKey: string,
  ): Promise<WeeklyGoal | null>;
  listInRange(
    studentId: string,
    fromWeekKey: string,
    toWeekKey: string,
  ): Promise<WeeklyGoal[]>;
  setCompletedBlocks(
    studentId: string,
    weekKey: string,
    blocks: readonly string[],
  ): Promise<WeeklyGoal>;
  incrementTestsDone(
    studentId: string,
    weekKey: string,
    delta: number,
  ): Promise<WeeklyGoal>;
  incrementSubjectTests(input: {
    studentId: string;
    weekKey: string;
    subject: string;
    count: number;
  }): Promise<void>;
  listSubjectTests(input: {
    studentId: string;
    weekKey: string;
  }): Promise<{ subject: string; count: number }[]>;
  /** Absolute per-subject count; `testsDone` becomes the sum of all records. */
  setSubjectTests(input: {
    studentId: string;
    weekKey: string;
    subject: string;
    count: number;
  }): Promise<void>;
}

/** 1-based page query. Use cases clamp page/pageSize before calling a port. */
export interface PageQuery {
  page: number;
  pageSize: number;
}

/** Admin user directory filters; every field applies to both the slice and the count. */
export interface AdminUserListQuery extends PageQuery {
  counselorId?: string;
  role?: Role;
  q?: string;
  onboarded?: "all" | "onboarded" | "pending";
}

/** Catalog admin filters; `q` matches the entity's text column, `active` narrows the slice and the count. */
export interface CatalogListQuery extends PageQuery {
  q?: string;
  active?: boolean;
}

export interface CatalogRepositoryPort {
  listNeeds(): Promise<Need[]>;
  listExams(): Promise<Exam[]>;
  findNeed(id: string): Promise<Need | null>;
  findExam(id: string): Promise<Exam | null>;
  listFields(): Promise<FieldRow[]>;
  listGrades(): Promise<GradeRow[]>;
  /** Active rows only; option lists. */
  listSubjects(): Promise<SubjectRow[]>;
  /** Every subject, retired included; stored slugs keep rendering their label. */
  listSubjectLabels(): Promise<SubjectRow[]>;
  listBooks(): Promise<BookRow[]>;
}

/** Admin read/write surface for the catalog entities, including retired rows. */
export interface CatalogAdminRepositoryPort {
  listFields(query: CatalogListQuery): Promise<Page<FieldRow>>;
  listGrades(query: CatalogListQuery): Promise<Page<GradeRow>>;
  listSubjects(query: CatalogListQuery): Promise<Page<SubjectRow>>;
  listBooks(query: CatalogListQuery): Promise<Page<BookRow>>;
  listNeeds(query: CatalogListQuery): Promise<Page<Need>>;
  listExams(query: CatalogListQuery): Promise<Page<Exam>>;
  listChapters(query: CatalogListQuery): Promise<Page<Chapter>>;

  findFieldByLabel(label: string): Promise<FieldRow | null>;
  findGradeByLabel(label: string): Promise<GradeRow | null>;
  findSubjectBySlug(slug: string): Promise<SubjectRow | null>;
  findBookBySlug(slug: string): Promise<BookRow | null>;
  findNeedByCode(code: string): Promise<Need | null>;
  findExamByCode(code: string): Promise<Exam | null>;
  findChapterByKey(input: {
    subject: string;
    field: string;
    grade: string;
    number: number;
  }): Promise<Chapter | null>;

  upsertField(input: {
    id?: string;
    label: string;
    sortOrder?: number;
  }): Promise<FieldRow>;
  upsertGrade(input: {
    id?: string;
    label: string;
    sortOrder?: number;
  }): Promise<GradeRow>;
  upsertSubject(input: {
    id?: string;
    slug: string;
    label: string;
    fieldLabels: string[];
    gradeLabels: string[];
    sortOrder?: number;
  }): Promise<SubjectRow>;
  upsertBook(input: {
    id?: string;
    slug: string;
    title: string;
    author: string;
    fieldLabel: string | null;
    codes: string[];
    sortOrder?: number;
  }): Promise<BookRow>;
  /** `code` is required on create; omit it on update to keep the stored code. */
  upsertNeed(input: {
    id?: string;
    code?: string;
    label: string;
  }): Promise<Need>;
  upsertExam(input: {
    id?: string;
    code?: string;
    label: string;
  }): Promise<Exam>;
  upsertChapter(input: {
    id?: string;
    subject: string;
    field: string;
    grade: string;
    number: number;
    title: string;
  }): Promise<Chapter>;

  retireField(id: string): Promise<void>;
  reactivateField(id: string): Promise<void>;
  retireGrade(id: string): Promise<void>;
  reactivateGrade(id: string): Promise<void>;
  retireSubject(id: string): Promise<void>;
  reactivateSubject(id: string): Promise<void>;
  retireBook(id: string): Promise<void>;
  reactivateBook(id: string): Promise<void>;
  retireNeed(id: string): Promise<void>;
  reactivateNeed(id: string): Promise<void>;
  retireExam(id: string): Promise<void>;
  reactivateExam(id: string): Promise<void>;
  retireChapter(id: string): Promise<void>;
  reactivateChapter(id: string): Promise<void>;
}

/** Admin user directory: paginated, role mutation only. */
export interface AdminUsersRepositoryPort {
  listUsers(query: AdminUserListQuery): Promise<Page<AdminUserRow>>;
  /** Users with `role === "counselor"` (assignment/option lists), fullName sorted. */
  listCounselors(): Promise<AdminCounselorOption[]>;
  findById(id: string): Promise<AdminUserRow | null>;
  countAdmins(): Promise<number>;
  updateRole(userId: string, role: AdminUserRow["role"]): Promise<void>;
  /** Support edit: display name + contact email only, never the role. */
  updateProfile(
    userId: string,
    input: { fullName: string; email: string | null },
  ): Promise<void>;
  /** Stores only the hash; the plaintext temp password never touches the DB. */
  resetPasswordHash(userId: string, passwordHash: string): Promise<void>;
}

export interface ChapterRepositoryPort {
  listForSubject(input: {
    subject: string;
    grade: string | null;
    field: string | null;
  }): Promise<Chapter[]>;
  findByIds(ids: readonly string[]): Promise<Chapter[]>;
}

export interface SchoolProgramRepositoryPort {
  listByStudent(studentId: string): Promise<SchoolProgramEntry[]>;
  create(input: NewSchoolProgramEntry): Promise<SchoolProgramEntry>;
  delete(input: { id: string; studentId: string }): Promise<void>;
}

export interface StudyPlanRepositoryPort {
  findForStudent(studentId: string): Promise<StudyPlan | null>;
  /** DB-filtered table slice; never used for header totals. */
  listEntries(
    studentId: string,
    query?: { subject?: string; dayOfWeek?: number },
  ): Promise<StudyPlanEntry[]>;
  upsertHeader(input: { studentId: string; counselorId: string; testsTarget: number }): Promise<StudyPlan>;
  upsertEntry(input: NewStudyPlanEntry): Promise<StudyPlanEntry>;
  deleteEntry(input: { studentId: string; entryId: string }): Promise<void>;
  /** Apply step only: upsert header, delete+create entries, one transaction. */
  replacePlanEntries(input: ReplacePlanInput): Promise<void>;
}

export interface StudentExamResultRepositoryPort {
  listRecent(studentId: string, take: number): Promise<StudentExamResult[]>;
  upsert(input: { studentId: string; examId: string; taraz: number }): Promise<StudentExamResult>;
}

export interface SupplementaryCourseRepositoryPort {
  listByStudent(studentId: string): Promise<SupplementaryCourse[]>;
  create(input: NewSupplementaryCourse): Promise<SupplementaryCourse>;
  delete(input: { id: string; studentId: string }): Promise<void>;
}

/** Exam occurrences, their budget rows and subject weights (admin + entry reads). */
export interface ExamBudgetRepositoryPort {
  listOccurrences(input: {
    grade: string;
    field: string;
  }): Promise<ExamOccurrence[]>;
  /** Every occurrence, for the admin budget editor index. */
  listAll(): Promise<ExamOccurrence[]>;
  /** Active legacy `Exam` rows (`examDate` null): the publisher catalog. */
  listPublisherLabels(): Promise<string[]>;
  findOccurrenceByCode(code: string): Promise<ExamOccurrence | null>;
  /** F3: admin-authored occurrence; `code` is derived by the use case. */
  createOccurrence(input: {
    code: string;
    label: string;
    publisher: string;
    grade: string;
    field: string;
    examDate: Date;
    volume: number | null;
  }): Promise<ExamOccurrence>;
  /** Metadata edit; `code` is immutable, budget rows/weights are untouched. */
  updateOccurrence(
    examId: string,
    input: {
      label: string;
      publisher: string;
      grade: string;
      field: string;
      examDate: Date;
      volume: number | null;
    },
  ): Promise<ExamOccurrence>;
  getForExam(
    examId: string,
  ): Promise<{
    exam: ExamOccurrence;
    budgets: ExamBudgetRow[];
    weights: ExamWeight[];
  } | null>;
  /** Batch read for exactly the requested exams; empty ids → `[]`, no query. */
  listForExams(examIds: readonly string[]): Promise<ExamContext[]>;
  replaceRows(examId: string, rows: readonly ExamBudgetRowInput[]): Promise<ExamBudgetRow[]>;
  replaceWeights(examId: string, weights: readonly ExamWeight[]): Promise<ExamWeight[]>;
}

/** `/exams` karname list filters. Absent/unknown means "no filter". */
export interface ExamResultListQuery {
  q?: string;
  status?: "withSubjects" | "totalsOnly";
}

/** One student's karname per exam, replaced as a whole. */
export interface ExamEntryRepositoryPort {
  /** The actor's own saved karnames, newest update first. */
  listResults(
    studentId: string,
    query?: ExamResultListQuery,
  ): Promise<ExamResultSummary[]>;
  /** Same history with subject rows, for the counselor snapshot (student-scoped). */
  listResultsWithRows(studentId: string): Promise<ExamResultDetail[]>;
  findResult(input: {
    studentId: string;
    examId: string;
  }): Promise<ExamResultRecord | null>;
  saveResult(input: {
    studentId: string;
    examId: string;
    taraz: number;
    note: string | null;
    rows: readonly ExamSubjectResultRow[];
  }): Promise<{ resultId: string }>;
}

/** Admin-managed ترم catalog, the same label lifecycle as `Need`. */
export interface TermRepositoryPort {
  listTerms(query: CatalogListQuery): Promise<Page<Term>>;
  listActiveTerms(): Promise<Term[]>;
  findTermByLabel(label: string): Promise<Term | null>;
  upsertTerm(input: { id?: string; label: string }): Promise<Term>;
  retireTerm(id: string): Promise<void>;
  reactivateTerm(id: string): Promise<void>;
}

/** One row of the supervision counselor table; «بدون پلن» uses the S5 definition. */
export type SupervisionCounselor = {
  id: string;
  fullName: string;
  studentCount: number;
  studentsWithoutPlan: number;
  hasOverdueHomework: boolean;
};

/** Table status filter; unknown URL values degrade to `all`. */
export type SupervisionStatusFilter =
  | "all"
  | "overdue"
  | "planless"
  | "no-students";

/** Name search is applied DB-level; status/sort/page stay in the use case. */
export type SupervisionQuery = { name: string };

/** System-level supervision gaps; only `role === "student"` rows are counted. */
export type SupervisionSnapshot = {
  studentsWithoutCounselor: number;
  studentsWithoutPlan: number;
  counselorsWithoutStudents: number;
  counselors: SupervisionCounselor[];
};

/** System-level aggregates for `/admin/dashboard`; reads only, no row fan-out. */
export interface AdminMetricsPort {
  countUsersByRole(): Promise<Array<{ role: Role; count: number }>>;
  countStudentCoverage(): Promise<{
    students: number;
    withExams: number;
    withGrades: number;
    withTests: number;
  }>;
  failedIngestionRuns(limit: number): Promise<{
    failedCount: number;
    recent: Array<{
      id: string;
      status: string;
      error: string | null;
      startedAt: Date;
      documentId: string | null;
    }>;
  }>;
  readSupervisionSnapshot(query: SupervisionQuery): Promise<SupervisionSnapshot>;
}

/** Who the review-request rows are scoped to; admin is read-only and global. */
export type ReviewRequestScope =
  | { kind: "student"; studentId: string }
  | { kind: "counselor"; counselorId: string }
  | { kind: "admin" };

export interface ReviewRequestQuery {
  scope: ReviewRequestScope;
  status: ReviewRequestStatus | "all";
  /** Optional per-student section on the counselor student page. */
  studentId?: string;
  page: number;
  pageSize: number;
}

export interface ReviewRequestRepositoryPort {
  create(input: { studentId: string; message: string }): Promise<PlanReviewRequest>;
  findById(id: string): Promise<PlanReviewRequest | null>;
  list(query: ReviewRequestQuery): Promise<Page<PlanReviewRequest>>;
  /** `from` guards immutability: a concurrent move loses with ConflictError. */
  transition(input: {
    id: string;
    from: ReviewRequestStatus;
    to: ReviewRequestStatus;
    response: string | null;
    handledBy: string;
  }): Promise<PlanReviewRequest>;
  stats(scope: ReviewRequestScope): Promise<ReviewRequestStats>;
}

/** ترمیم grades: the student's goal type decides whether entry is offered. */
/** `/grades` list filters. Absent/unknown means "no filter". */
export interface SchoolGradeListQuery {
  subject?: string;
  status?: "pass" | "fail";
}

export interface SchoolGradeRepositoryPort {
  getForStudent(
    studentId: string,
    query?: SchoolGradeListQuery,
  ): Promise<{ goalType: string | null; rows: SchoolGradeRow[] }>;
  upsert(input: {
    studentId: string;
    term: string;
    subject: string;
    score: number;
    maxScore: number;
  }): Promise<SchoolGradeRow>;
}

/** ۵.۱۱: the model only ever completes one prompt; no tool use, no streaming. */
export interface PlanModelPort {
  /** `retryFeedback` is the system message appended after a parse rejection. */
  complete(
    prompt: string,
    options?: { retryFeedback?: string },
  ): Promise<string>;
}

export interface ProposalRepositoryPort {
  create(input: NewStudyPlanProposal): Promise<StudyPlanProposal>;
  listForStudent(studentId: string, take: number): Promise<StudyPlanProposal[]>;
}

/** The replace-in-one-transaction payload; tests assert it is the only writer. */
export interface ReplacePlanInput {
  studentId: string;
  counselorId: string;
  entries: readonly {
    dayOfWeek: number;
    subject: string;
    minutes: number;
    testsTarget: number;
    note: string | null;
  }[];
}

/** Who the ticket rows are scoped to; a URL param never widens it. */
export type TicketScope =
  | { kind: "author"; authorId: string }
  | { kind: "assigned"; counselorId: string }
  | { kind: "support" };

/** Task/author filters; every field applies to both the slice and the count. */
export interface TicketListQuery {
  scope: TicketScope;
  status: TicketStatus | "all";
  /** Author fullName/username contains; always ANDed with the scope's WHERE, blank means none. */
  q?: string;
  page: number;
  pageSize: number;
}

/** One support-ticket category; `label` is the natural key. */
export interface TicketCategory {
  id: string;
  label: string;
  active: boolean;
  sortOrder: number;
}

/** Admin category list; `q` on label, `active` narrows both slice and count. */
export interface TicketCategoryListQuery extends PageQuery {
  q?: string;
  active?: boolean;
}

export interface TicketCategoryRepositoryPort {
  /** Active only, ordered by sortOrder then label (create-form options). */
  listActive(): Promise<TicketCategory[]>;
  /** Admin list, including retired rows. */
  listAll(query: TicketCategoryListQuery): Promise<Page<TicketCategory>>;
  findByLabel(label: string): Promise<TicketCategory | null>;
  create(input: { label: string; sortOrder?: number }): Promise<TicketCategory>;
  update(input: { id: string; label: string; sortOrder?: number }): Promise<TicketCategory>;
  /** Retire/reactivate; there is no delete path. */
  setActive(id: string, active: boolean): Promise<void>;
}

export interface SupportTicketRepositoryPort {
  create(input: {
    authorId: string;
    categoryId: string;
    title: string;
    content: string;
  }): Promise<SupportTicket>;
  findById(id: string): Promise<SupportTicket | null>;
  listMessages(ticketId: string): Promise<SupportTicketMessage[]>;
  list(query: TicketListQuery): Promise<Page<SupportTicket>>;
  /** Appends a message and sets the next status in one transaction; `from` guards. */
  addMessage(input: {
    id: string;
    authorId: string;
    content: string;
    from: TicketStatus;
    to: TicketStatus;
    handledBy: string | null;
  }): Promise<SupportTicket>;
  /** Status-only move (شروع بررسی / بستن); `from` guards concurrency. */
  setStatus(input: {
    id: string;
    from: TicketStatus;
    to: TicketStatus;
    handledBy: string | null;
    closedAt: Date | null;
  }): Promise<SupportTicket>;
  /** Assigns/re-assigns/unassigns in one call; `from` guards concurrency. */
  setAssignee(input: {
    id: string;
    from: TicketStatus;
    to: TicketStatus;
    handledBy: string | null;
    assignedCounselorId: string | null;
    assignedAt: Date | null;
  }): Promise<SupportTicket>;
  stats(scope: TicketScope): Promise<TicketStats>;
}
