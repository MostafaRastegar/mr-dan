---
name: mro-data-model
description: "Data model and query rules. Load when designing queries, mutations, or schema changes."
---

# Data Model

Authoritative source: `prisma/schema.prisma` (migrations in `prisma/migrations/`).
Read it before writing any query. Vector data lives in Chroma (text + embedding +
metadata), relational data in PostgreSQL.

## Entities

- `Document` — RAG corpus, admin-owned. `contentHash` unique (dedupe); no soft
  delete (hard delete, Chroma first then Postgres).
- `IngestionRun` — audit log, `status` started | succeeded | failed; nullable
  `documentId` (`onDelete: SetNull`).
- `Conversation` — chat thread, not user-scoped (no owner FK; the list is
  global to signed-in users). No soft delete; messages cascade.
- `Message` — belongs to `Conversation` (cascade); `role` user | assistant |
  system; `sources` JSON.
- `CacheEntry` — semantic/LLM cache keyed by `key`; TTL via `expiresAt`.
- `User` — advising account, self-owned; `role` student | counselor | admin |
  operator and `goalType` konkur | termim | both (zod-validated strings, not PG
  enums); self-relation `counselorId` → `students` (`onDelete: SetNull`) is the
  counselor↔student link; `onboardedAt` is a one-way lifecycle flag (set once when
  all 5 onboarding sections are complete, never cleared); no soft delete.
- `Session` — login session; `tokenHash` unique (sha256); expires via
  `expiresAt`; cascades on user delete.
- `Group` — counselor-owned (`counselorId` cascade); students join via
  `User.groupId`.
- `WeeklySchedule` — student-owned, cascade; unique (student, day, startMinute).
- `Homework` — student-owned, cascade; `completedAt` null = pending;
  `priority` 3/2/1.
- `FreeTimeBudget` — student-owned per Iran day; unique (student, dayKey).
- `HomeworkPlanEntry` — belongs to a `FreeTimeBudget` (composite FK student+day)
  and a `Homework`; cascade.
- `MealPlan` — student-owned per Iran day; unique (student, dayKey).
- `WeeklyGoal` — student-owned per Iran week; unique (student, weekKey).
- `StudyPlan` — one per student (`studentId` unique), created by `counselorId`.
- `StudyPlanEntry` — belongs to `StudyPlan` via `studentId`; cascade.
- `SchoolProgramEntry` — student-owned; unique (student, day, subject).
- `StudentExamResult` — student-owned karname; `note`; unique (student, exam);
  cascade to `StudentExamSubjectResult`.
- `ExamSubjectBudget`, `ExamSubjectWeight` — per-occurrence budget rows and
  subject coefficients; cascade on exam delete; unique (exam, subject, volume,
  kind) and (exam, subject).
- `StudentExamSubjectResult` — per-subject karname row; cascade from
  `StudentExamResult`; unique (result, subject, volume).
- `SchoolGrade` — student-owned term grade; unique (student, term, subject).
- `Term` — term-label catalog, seeded; `label` unique, `active`; renames are
  non-retroactive because `SchoolGrade.term` stores the label.
- `TestRecord` — student-owned test counts; unique (student, subject, weekKey).
- `SupplementaryCourse` — student-owned; cascade.
- `StudyPlanProposal` — append-only AI-advisor audit trail; student-owned cascade;
  `status` applied|failed; `rawOutput`, `failureReason`, `missingBlocks`,
  `appliedAt`; index (studentId, createdAt).
- `PlanReviewRequest` — student-owned review request; cascade; `status`
  open|in_review|resolved; `message` required; `response`/`handledBy`/`resolvedAt`
  on resolution; indexes (status, createdAt) and (studentId, status).
- `SupportTicket` — author-owned (student/counselor) support ticket; cascade;
  `status` open|in_review|answered|closed plus `from` guard in use cases;
  `categoryId` FK, `handledBy`, `closedAt`, `assignedCounselorId` (FK
  `onDelete: SetNull`, `TicketAssignee` back-relation) + `assignedAt`; indexes
  (authorId, createdAt), (status, createdAt), (categoryId),
  (assignedCounselorId).
- `SupportTicketMessage` — belongs to `SupportTicket` (cascade); author FK
  cascade; `content`; index (ticketId, createdAt).
- `TicketCategory` — support-category catalog, admin/operator-managed;
  `label` unique, `active`, `sortOrder`; retire via `active=false`, never delete.
- `Need`, `Exam`, `Chapter` — reference catalogs, seeded; `active` flag = soft
  retirement (filter `active` in listing queries). `Exam` with `examDate != null`
  is an authored occurrence (grade, field, publisher, volume); null date keeps
  the legacy publisher catalog row.
- `Chapter` — unique (subject, field, grade, number).
- `Field` — catalog, admin-owned (`/admin` panel); `label` unique, `active`,
  `sortOrder`.
- `Grade` — catalog, admin-owned; `label` unique, `active`, `sortOrder`.
- `Subject` — catalog, admin-owned; `slug` unique, `label`, `fieldLabels` and
  `gradeLabels` (`String[]`), `active`, `sortOrder`.
- `Book` — catalog, admin-owned; `slug` unique, `title`, `author`, optional
  `fieldLabel`, `codes` (`String[]`), `active`, `sortOrder`.
- Catalog literals are seeded by `scripts/seed-advising.ts`; the DB is the
  source of truth (no static `FIELDS`/`GRADES`/`SUBJECTS`/`BOOKS` constants).
  No catalog FK exists to business tables: `subject`, `fieldLabel` and
  `gradeLabel`-style columns are slug/label strings validated at the boundary.

## Rules

- No soft-delete column anywhere: filter by `active` (catalogs), `status`
  (runs), `completedAt`, or `expiresAt` instead.
- List reads take optional filter args defined on the port — `DocumentListQuery`,
  `ExamResultListQuery`, `SchoolGradeListQuery`, `CatalogListQuery`,
  `listStudentsPaged(..., q?)`, `StudyPlanRepositoryPort.listEntries(studentId, query?)`
  — and the Prisma adapter applies them; no filter default may narrow a result.
- Read the schema first; never invent a field or relation.
- Select only needed columns; batch or join to avoid N+1.
- Every mutation re-checks the session and ownership server-side (see
  `src/server/advising-guards.ts`).
- Day/week keys are Iran-local strings: `dayKey` = `YYYY-MM-DD` (UTC+03:30),
  `weekKey` = Saturday of the Iran week.
- Schema changes: add a migration; never edit an applied one. Do not touch
  `prisma/schema.prisma` before the UI gate is approved.
- Unknown behavior is a question for the human, not a guess.

## Pitfalls

- A header total that is the sum of child rows (`StudyPlan.testsTarget` = Σ `StudyPlanEntry.testsTarget`) must be written in the same transaction as the rows — `replacePlanEntries` (`prisma-study-plan-repository.ts:210`) originally upserted only `studentId`/`counselorId` while readers showed the stale header — a stored derivative is written by its writer at write time, never left for a reader to recompute.
