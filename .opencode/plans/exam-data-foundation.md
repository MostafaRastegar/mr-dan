# Plan: exam-data-foundation

Feature: DB models + seed + two UI surfaces (admin exam-budget editor, student exam-result & school-grade entry). No dashboards, no AI.
Phases.md anchor: فاز ۵.۵ (new block). Stack pinned per `mro-project-stack` — unchanged.

Prior findings: `.opencode/reviews/admin-panel-catalog.md` (no CRITICAL/HIGH; two MEDIUMs carried below). `.opencode/reviews/phase-5-2-schedule-homework-study.md`: no CRITICAL/HIGH headings.

Constraints from prior findings (binding here):
- PF-1: `test/architecture.test.ts:221-248` triad detection misses `@/app/...`-alias `.vm` imports. New admin pages import their vm **relatively** so the rule applies.
- PF-2: never `.catch(() => [])` a page read; use the `readAdminPage` readFailed pattern.
- PF-3: README must describe subject selection as DB-fed (`Subject` table / admin panel), never the deleted static catalog.

## Fixed decisions (from human — do not re-litigate)

1. Schema + entry forms first; MVP dashboards (no charts) later, not here.
2. Budgets are admin-authored per exam occurrence, stored, editable; first seed = قلمچی ۱۲تجربی پاییز ۱۴۰۵ from the CSV, idempotent.
3. Exam carries grade + field + examDate; budgets belong to an occurrence.
4. ترمیم needs `SchoolGrade` + `User.goalType` (konkur | termim | both).
5. Karname fields = `docs/azmoon/karname-form.md` exactly.
6. Budget rows seeded with status `confirmed` | `needs_review` (CSV قطعی / نیاز به تأیید).

## Design decisions & trade-offs

- **Exam becomes an occurrence table.** Legacy rows `qalamchi|gheyme-dou|gaj|sanjesh` (publisher catalog, seeded today, used by the profile taraz select) are **kept, occurrence fields null**, and hidden from entry flows via `examDate != null`. Trade-off: avoids cascading deletion of existing `StudentExamResult` rows; mixed semantics contained by one invariant; cleanup deferred (OQ-3).
- **Budget row volume.** CSV درس = one row per book volume (زیست ۱، زیست ۲، …). Model: `subject` (Subject.slug) + `volume Int?` (۱=دهم، ۲=یازدهم، ۳=دوازدهم; null = whole-subject, e.g. زمین‌شناسی) + `kind` (`budget` for بودجه (۳) | `foundation` for پایه (۱ و ۲)). Volume→grade mapping powers weak-chapter scoping against `Chapter(subject, field, grade)`; documented as seed assumption.
- **Weak chapters** = `String[]` of `Chapter.id`, max 3, validated server-side ⊆ chapters implied by that exam's budget rows (subject match; `field = exam.field`; grade = volume→grade, null volume → all grades of the exam's grade band that have chapters for the subject).
- **Capabilities**: follow the existing read/write pair pattern → `exam:read`, `exam:write`, `grade:read`, `grade:write`, all student-only. Counselor entry stays a future additive change (OQ-2).
- **Page placement** (justification): top-level student pages `/exams` and `/grades` in the `(advising)` group — consistent with `/schedule`, `/homework`, `/nutrition` self-service surfaces, nav-gated, and keeps profile from bloating. Admin budget/weights editor is a subpage `/admin/catalog/exams/[examId]` (wildcard `capability:catalog:manage` row already in the matrix; explicit key still added — the matrix is exact).
- **Mock mechanism**: AGENTS.md-sanctioned `UI_MOCK=1` branch in `src/server/container.ts` wiring exam-data use cases to in-memory fakes in `test/fakes/` (plain classes, no vitest import). Fallback if the `test/` path is not importable from src: colocate fakes in `src/server/fakes/` and re-export from `test/fakes/`. Fixtures are deleted at the backend stage; fakes stay for unit tests.
- **percent** = `Int` 0..100 (samples are integers; matches `taraz Int`). `SchoolGrade.score` = `Float` with `maxScore Int @default(20)` (معدل ترمیم has decimals). Both listed in OQ for confirmation.
- `errorType` (`conceptual | calculation | carelessness`, nullable) and `note` (one line, on the result) are included — karname-form.md lists them (optional counselor analysis / یک‌خطی).

## A. Schema (migration `exam_data_foundation`, additive)

```prisma
model Exam {                       // extend
  grade    String?   // Grade.label e.g. "دوازدهم"; occurrence field
  field    String?   // Field.label  e.g. "علوم تجربی"
  examDate DateTime? // Gregorian date, Iran midnight; null = legacy catalog row
  publisher String?  // F3: exam source label, e.g. "قلمچی" (create-form field, no FK catalog)
  volume    Int?     // F3: optional series volume 1..3 on the occurrence (labeling/derivation); budget rows keep their own volume
  budgets  ExamSubjectBudget[]
  weights  ExamSubjectWeight[]
  subjectResults StudentExamSubjectResult[] // via StudentExamResult? no — child of result; see below
}

model ExamSubjectBudget {
  id        String  @id @default(uuid())
  examId    String
  exam      Exam    @relation(fields: [examId], references: [id], onDelete: Cascade)
  subject   String  // Subject.slug, DB-catalog-validated at the boundary
  volume    Int?    // 1|2|3; null = whole subject
  kind      String  // "budget" | "foundation"
  topic     String? // مبحث, free text
  pagesFrom Int?
  pagesTo   Int?
  status    String  // "confirmed" | "needs_review"
  sortOrder Int     @default(0)
  @@unique([examId, subject, volume, kind])
  @@index([examId])
}

model ExamSubjectWeight {
  id      String @id @default(uuid())
  examId  String
  exam    Exam   @relation(fields: [examId], references: [id], onDelete: Cascade)
  subject String // Subject.slug
  weight  Int    // relative, > 0
  @@unique([examId, subject])
}

model StudentExamResult {          // extend
  note          String?   // یادداشت یک‌خطی
  subjectResults StudentExamSubjectResult[]
}

model StudentExamSubjectResult {
  id             String  @id @default(uuid())
  resultId       String
  result         StudentExamResult @relation(fields: [resultId], references: [id], onDelete: Cascade)
  subject        String  // Subject.slug
  volume         Int?
  percent        Int     // 0..100
  wrongCount     Int?
  totalCount     Int?
  blankCount     Int?
  timeStatus     String  // "low" | "ok" | "high"  (کم/مناسب/زیاد)
  errorType      String? // "conceptual" | "calculation" | "carelessness"
  weakChapterIds String[] @default([]) // Chapter.id, max 3, budget-scoped
  @@unique([resultId, subject, volume])
  @@index([resultId])
}

model SchoolGrade {
  id        String  @id @default(uuid())
  studentId String
  student   User    @relation("StudentSchoolGrades", fields: [studentId], references: [id], onDelete: Cascade)
  term      String  // Term.label; validated server-side against ACTIVE Term rows (renames non-retroactive — retired-label precedent)
  subject   String  // Subject.slug
  score     Float
  maxScore  Int     @default(20)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  @@unique([studentId, term, subject])
  @@index([studentId, term])
}
model Term {                       // catalog, admin-owned; same shape as Need (no FK from SchoolGrade)
  id     String  @id @default(uuid())
  label  String  @unique
  active Boolean @default(true)
}

// User: goalType String? // "konkur" | "termim" | "both" — zod-validated, matches role convention
// User: schoolGrades SchoolGrade[] @relation("StudentSchoolGrades")
```

Nullable `volume` in `@@unique` (PG: NULLs distinct) → upserts resolve `findFirst` then create/update; no DB-enforced dedupe for whole-subject rows. Accepted; seed is the only bulk writer.

## B. Seed (`scripts/seed-advising.ts`, idempotent extension)

- Add `Subject` `{ slug: "zamin", label: "زمین‌شناسی", fields: ["علوم تجربی"] }` if absent.
- Add `Term` catalog rows (upsert by label): «نوبت اول ۱۴۰۵–۱۴۰۶»، «نوبت دوم ۱۴۰۵–۱۴۰۶».
- Create 8 occurrences, upsert by `code`:
  `qalamchi-12tajrobi-1405-mehr03|mehr10|mehr17|aban01|aban15|aban29|azar13|azar20`, label `قلمچی ۱۲ تجربی — <Persian date>`, grade `دوازدهم`, field `علوم تجربی`, examDate (assumption Mehr 1 1405 = 2026-09-23; verify in review): 09-25, 10-02, 10-09, 10-23, 11-06, 11-20, 12-04, 12-11 (2026). The CSV row «۳ و ۱۰ مهر» maps to **both** mehr03 and mehr10.
- Budget rows: direct 1:1 from CSV (13 rows per occurrence — `پایه (۱ و ۲)` rows are already one row per volume). Statuses verbatim: قطعی→`confirmed`, نیاز به تأیید→`needs_review`. Persian digits → ASCII for pages. Upsert per row on `(examId, subject, volume, kind)`; زمین row (volume null) via findFirst.
- Weights per occurrence: `zist 5, shimi 4, fizik 3, riazi 3, zamin 2, farsi 1, arabic 1, dini 1, english 1`. **Assumption documented in seed comment**: human-estimated relative konkur coefficients (prompt block [۱۰] placeholder), not CSV-derived.
- Legacy 4 exam rows untouched.

## Stage UI (mock) — first implement dispatch

All data through domain-model types; source = in-memory fakes wired behind `UI_MOCK=1` (see Design decisions). No DB writes, no migration, no schema edit in this stage. Every list: empty/loading/error states; every interactive element: `data-testid` from `src/constants/test-ids.ts`; RTL/Persian labels; no `revalidatePath`; `router.refresh()` after success.

Files (triads per `mr-dan-frontend`; vm imported relatively per PF-1):
- `src/app/admin/catalog/exams/page.tsx` — extend: new «آزمون‌های دارای بودجه» section listing occurrences (`examDate != null`, latest first) each linking to `/admin/catalog/exams/[examId]`, plus a «ثبت آزمون» create form (F3: publisher, title/label, grade, field, examDate, volume — N1: `publisher`/`grade`/`field` are `Select`s fed from admin-populated DB catalogs, active rows only) as a modal or inline block; the existing legacy publisher catalog table is retained below it for now (F4 below decides its fate) (same guard, `readAdminPage` pattern, PF-2).
- `src/app/admin/catalog/exams/[examId]/page.tsx` — guard `requireCapability("catalog:manage")` + occurrence meta + budget rows + weights (readFailed pattern, PF-2). `exam-editor.vm.tsx` + `exam-editor.view.tsx`; `_components/budget-rows-editor.vm.tsx/.view.tsx` (inline add/edit/delete rows), `_components/weights-editor.vm.tsx/.view.tsx`.
- `src/app/admin/catalog/exams/exams.actions.ts` + `_components/create-occurrence-form.vm.tsx/.view.tsx` — F3 create surface dispatching `createExamOccurrenceAction`.
- `src/app/admin/catalog/terms/` — `page.tsx` + `terms.actions.ts` via the existing `runCatalogAction` kit / `CatalogManagerWrapper` config pattern (label + retire/reactivate; no code/slug).
- `src/app/(advising)/exams/` — `page.tsx` (guard `requireCapability("exam:read")`), `exam-entry.vm.tsx`, `exam-entry.view.tsx`, `_components/subject-result-rows.vm.tsx/.view.tsx`, `exams.actions.ts` (`saveExamResultAction`, mock ok path).
  Surface: exam `Select` (occurrences matching actor grade/field, latest first), taraz, one row per budget subject of the picked exam (percent, wrong/total, blank, timeStatus radio, weak-chapter multi-select limited to that exam's budget scope, max 3), note. Row optional (عمومی rows minimal per karname-form: percent only). Below the form, a «کارنامه‌های ثبت‌شده» table of the student's own saved results (exam label + date, taraz, subject-row count, updated, «ویرایش» reopens the same form prefilled) with empty and read-failed states.
- `src/app/(advising)/grades/` — same triad + `grades.actions.ts` (`saveSchoolGradeAction`, mock ok). Surface: term (`Select` fed by active `Term` catalog labels) + subject + score/maxScore rows, only meaningful for `goalType termim|both` (others see an honest empty state + pointer). Below the form, a «سابقهٔ نمرات» table of the student's own saved grades across terms with «ویرایش» per row (opens the form prefilled; saving upserts on `(student, term, subject)`); no delete action anywhere; empty and read-failed states.
- `src/app/(advising)/advising-nav.config.ts` — nav group «آزمون»: `/exams` (`exam:read`, student), `/grades` (`grade:read`, student). Architecture test syncs roles automatically.
- `src/constants/test-ids.ts` — new TEST_IDS entries.
- `test/fakes/in-memory-exam-data.ts` — fakes for the new ports; `src/server/container.ts` — `UI_MOCK=1` branch.

**Human demo checkpoint between stages** (blocking): `UI_MOCK=1 pnpm dev` — admin edits budget rows of آبان ۱۵ and saves; student opens /exams, picks آبان ۱۵, enters a karname row with weak chapters, saves; ترمیم student sees /grades. Written approval before Stage Backend.

## Stage Backend

- Domain (`src/modules/advising/domain/`): `models.ts` types (`ExamBudgetRow`, `ExamWeight`, `ExamSubjectResultRow`, `SchoolGradeRow`, occurrence fields on `Exam`); `ports.ts` (`ExamBudgetRepository` — budgets+weights read/replace for an exam; `SchoolGradeRepository`; extend `StudentExamResultRepository` with subject-row upsert + entry-context read); `capabilities.ts` — add the 4 caps, student-only.
- Application: `application/exam-entry.ts` — `GetExamEntryContextUseCase` (exam + budget rows + allowed chapters + the student's existing result for prefill), `ListExamResultsUseCase` (self-scoped read for «کارنامه‌های ثبت‌شده»: only `studentId = actor.id`, exam label/date joined, subject-row count, newest updated first), `SaveExamResultUseCase` (actor must be the student, `exam:write`; validates bounds + weak-chapter scope; `$transaction` upsert result + rows). `application/school-grade.ts` — `SaveSchoolGradeUseCase` (upsert on `(studentId, term, subject)`; no delete path exists), `ListSchoolGradesUseCase` (self-scoped «سابقهٔ نمرات» read across terms; term validated against active `Term` labels; use case lists active terms for the form). `application/exam-admin.ts` — `ListExamOccurrencesUseCase` (real DB: `examDate != null`, examDate desc, powers the «آزمون‌های دارای بودجه» section), `CreateExamOccurrenceUseCase` (F3: publisher, title, grade, field, examDate, volume → occurrence row with occurrence-only `code` derived server-side, e.g. `<publisher-slug>-<grade-slug>-<date-slug>` unique-checked), `SaveExamOccurrenceUseCase`, `SaveExamBudgetUseCase` (full-row replace per exam), `SaveExamWeightsUseCase`, plus `Term` catalog CRUD use cases in the existing catalog-admin area (same rails: label unique, retire/reactivate) — all `catalog:manage`, reuse `runCatalogAction` kit from `src/app/admin/catalog/_action-kit.ts`.

**F4 — legacy exam catalog surface (evidence-gated removal, human-authorized):** if nothing besides the legacy taraz quick-entry (AC-8) reads admin-authored legacy `Exam` rows, the legacy create/edit form, its `EXAM_CONFIG` catalog config, its nav entry and testids are **deleted** — no row/data deletion, no data-loss migration; otherwise rows and flow stay and the reading dependency must be named in the PR/behavior doc. Evidence command: `grep -rn "EXAM_CONFIG" src/` plus a consumer grep of legacy rows (`examDate: null` reads).

**Findings N1–N4 (human real-DB smoke, authorized):**
- **N1** — create-occurrence selects are catalog-fed: `grade` ← active `Grade` labels, `field` ← active `Field` labels, `publisher` ← an admin-authored source catalog. Publisher source decision: if F4 retains the legacy admin surface, its table stays the publisher source; otherwise the smallest new catalog-kit catalog (`ExamSource`: id, label unique, active — single publishing concept, no dual source) is added and the legacy rows' publisher role is superseded. Server-side existence/active validation on all three; unknown/inactive label → Persian field error, zero writes. Publisher catalog ownership is OQ-6.
- **N2** — occurrence metadata (publisher, title, grade, field, examDate, volume) is editable on `/admin/catalog/exams/[examId]` via the metadata section of `exam-editor`. Rule protecting rows: a `field` change that would leave any existing budget or weight subject outside the new field is rejected (`exam_scope_conflict`, 422, field `field`) with zero writes; publisher/title/grade/examDate/volume always editable.
- **N3** — the `[examId]` budget editor and its server validation are scoped to the exam's `field` and `grade`: subject options and `SaveExamBudgetUseCase` validation accept only `Subject` rows whose `fieldLabels` include `exam.field` (else `subject_out_of_field`); the weak-chapter chapter scope filters `Chapter` by `field = exam.field` and grade via volume→grade.
- **N4** — student reachability: a student with grade «دوازدهم» + field «علوم تجربی» sees the nav entries and gets HTTP 200 with data on `/exams` and `/grades`; counselor and admin are redirected away (inverse gate); a student with an incomplete profile (null grade/field) sees the Persian `profile_incomplete` state on both pages. `SaveExamResultUseCase` re-checks profile↔exam match server-side → mismatch returns `exam_out_of_profile` (ActionState 422), zero writes.
- Infrastructure: `prisma-exam-budget-repository.ts`, `prisma-school-grade-repository.ts`, extend `prisma-student-exam-result-repository.ts` + the admin exams repository; `Term` catalog rides the existing catalog-admin repository/kit (no bespoke adapter). Explicit `select`, row→domain mapping, error wrap with `cause`.
- Presentation: zod schemas in `src/modules/advising/presentation/exam-schemas.ts` (subjects and term labels validated against DB catalog via `catalogOptions`-fed factories, per PF-3 precedent); Persian `fieldErrors` in `messages.ts`.
- Actions become real (`runAction` body → use case via container); fixtures/mock branch deleted; `redirect()` outside `runAction`.
- `scripts/seed-advising.ts` per §B; `src/server/container.ts` real wiring.

### ActionState contracts

```ts
saveExamResultAction(prev, fd): ActionState<{ resultId: string }>        // exam_required | exam_out_of_profile | percent_invalid | weak_chapter_out_of_scope | too_many_weak_chapters | forbidden
saveSchoolGradeAction(prev, fd): ActionState<{ id: string }>             // term_required | score_invalid | forbidden
saveExamBudgetAction(prev, fd): ActionState<{ examId: string }>          // catalog:manage only | budget_row_invalid
saveExamWeightsAction(prev, fd): ActionState<{ examId: string }>
saveExamOccurrenceAction(prev, fd): ActionState<{ examId: string }>      // date/grade/field required for occurrence
```

### Invariants (contract core)

1. A request without `exam:write` never mutates exam data; without `catalog:manage` never mutates budgets/weights/occurrences.
2. A karname's weak chapters are always ⊆ the chapters implied by that exam's budget rows, and ≤ 3.
3. `0 ≤ percent ≤ 100`; `wrongCount ≤ totalCount`; `blankCount ≤ totalCount`; `weight > 0`; `0 ≤ score ≤ maxScore`.
4. An entry flow only ever lists exams with `examDate != null` ∧ `grade = actor.grade` ∧ `field = actor.fieldOfStudy`; a save whose exam does not match the actor's profile is rejected server-side (`exam_out_of_profile`).
5. `(studentId, examId)` stays unique — re-saving updates, never duplicates.
6. Both history surfaces (`/exams` «کارنامه‌های ثبت‌شده», `/grades` «سابقهٔ نمرات») are self-scoped reads only: a student never sees another student's rows; the school-grade surface has no delete path — saving upserts on `(student, term, subject)`; each list renders its honest empty and read-failed states (a failed read is never swallowed — PF-2).

### Edge cases

- Student with null grade/fieldOfStudy → /exams shows a Persian "پروفایل را کامل کن" state, no exam list (`profile_incomplete` precedent).
- Exam with no budget rows → weak-chapter multi-select disabled with hint; percent-only rows still savable (karname-form minimum: درصد + فصل ضعیف؛ درصد alone is valid input).
- Concurrent double submit → unique `(resultId, subject, volume)` + upsert = one row, no dup.
- `totalCount` present but `wrongCount` absent → allowed (nullable), no cross-field requirement beyond bounds.
- Subject slug retired (`active=false`) after budget authored → budget rows render read-only label (slug fallback), entry rows for it still editable (history is real).
- Seed re-run after admin edits budget rows → per-row upsert preserves edits; only missing rows are added.

## Tests

- `test/advising/exam-data-integration.test.ts` — real Postgres (graceful skip pattern): occurrence relations, cascades (delete exam → budgets/weights/results), unique `(studentId, examId)` upsert, subject-row cascade, weak-chapter scope query, SchoolGrade unique.
- `src/modules/advising/application/exam-entry.test.ts` — fakes: authz (student-only; counselor/admin/operator → ForbiddenError), weak-chapter scope + max-3, percent/bounds errors, upsert-not-duplicate, `profile_incomplete`; `ListExamResultsUseCase` self-scoped (a second student's rows are never returned; empty list for a fresh student; failed read propagates as the honest error state, never `.catch(() => [])`).
- `src/modules/advising/application/school-grade.test.ts` — bounds, upsert, authz, term label validated against active Terms: seeded labels pass, unknown label → `term_invalid`, retired label rejected; `ListSchoolGradesUseCase` self-scoped across terms (other students' rows never returned; upsert on `(student, term, subject)` never duplicates; no delete path exists).
- `src/modules/advising/application/exam-admin.test.ts` — occurrence create (F3: required fields, derived-code uniqueness → `code_conflict`, `catalog:manage` rail; N1: `grade`/`field`/`publisher` validated against active catalog labels → `*_invalid` Persian field errors), occurrence metadata edit (N2: field change that orphans an existing budget/weight subject → `exam_scope_conflict`, zero writes; compatible edit succeeds), occurrence list (only `examDate != null`, newest first), budget replace (N3: subject outside exam field → `subject_out_of_field`), weights replace, `catalog:manage` rails, Term catalog CRUD rails (label unique, retire/reactivate). F4: if the legacy surface is removed, its generic-config tests are deleted in the same diff; if retained, they stay green and the reading dependency is named in the test file header comment.
- `tests/e2e/access-control.spec.ts` — N4 group «exam surfaces»: student (دوازدهم + تجربی) reaches `/exams` and `/grades` (nav entry visible, 200) and sees their own history tables («کارنامه‌های ثبت‌شده» row after a save, «سابقهٔ نمرات» row after a save; fresh student → empty state, «ویرایش» reopens the form prefilled); counselor and admin are redirected away; profile-incomplete student sees the `profile_incomplete` state. Behind `E2E_ENABLED=true`.
- `test/advising/seed.test.ts` — extend idempotency: 8 occurrences, 13 budget rows each, 9 weights each, stable across double run.
- `test/architecture.test.ts` — PAGE_GATES + `app/admin/catalog/exams/[examId]/page.tsx`, `app/admin/catalog/terms/page.tsx`, `app/(advising)/exams/page.tsx`, `app/(advising)/grades/page.tsx`; nav capability↔roles sync picks up new links automatically.

## Out of scope (future)

Dashboards (MVP no-chart later), `StudentContext` aggregate, counselor full-student view, AI/prompt blocks [۱]–[۱۰] integration, SchoolExamEvent, subject position/progress tracking, chapter↔budget-topic precise mapping, counselor karname entry.

## Documentation impact

- `README.md`: new «آزمون‌ها و کارنامه» section (student /exams + /grades — entry forms plus the self-scoped history tables «کارنامه‌های ثبت‌شده» and «سابقهٔ نمرات» with edit-only upsert and no delete, one or two lines each), admin occurrence create + metadata edit + budget/weights editor under پنل مدیریت, «آزمون‌های دارای بودجه» list; create/edit flows state the catalog-fed selects and the `budget_rows_conflict` rule), pages list; catalog list gains `Term` (`/admin/catalog/terms`) and reflects the F4 outcome (legacy exams form entry removed, or annotated with its retained dependency) plus the N1 publisher source if a new catalog appears; DB-fed catalog wording only (PF-3).
- `docs/behaviors/exam-data.md` (new, `mro-behavior-docs`): observable behavior — occurrence list + create + metadata edit (`budget_rows_conflict` rule), Term catalog, term-label validation (renames non-retroactive), field/grade-scoped budget editor, student reachability incl. the save-side `exam_out_of_profile` 422 line and the inverse gate (counselor/admin redirected), the self-scoped history surfaces («کارنامه‌های ثبت‌شده» / «سابقهٔ نمرات»: no cross-student rows, edit-only upsert on `(student, term, subject)`, no delete, empty/read-failed states), the F4 legacy-surface decision and its named dependency (if retained), `source_files` = real touched paths, `last_verified` set at completion.
- `docs/behaviors/roles-and-access.md`: capability table rows (`exam:*`, `grade:*` student-only) + page-gate matrix additions.
- `docs/plan/phases.md`: new `### فاز ۵.۵ — دادهٔ آزمون` block (goal, gate, plan link).
- `CHANGELOG.md` (after final approval, not now): draft — «مبنا داده آزمون: مدل بودجهٔ آزمون، وزن دروس، کارنامهٔ درس‌به‌درس و نمرات ترمیم + سید قلمچی ۱۲تجربی پاییز ۱۴۰۵».
- No new env var documented beyond `UI_MOCK` (dev-only mock flag — one line in README dev section).

## Acceptance Criteria

- [x] AC-1 [backend]: When `scripts/seed-advising.ts` runs twice, exam/budget/weight counts are stable at 8 occurrences × (13 budget rows + 9 weights), and budget statuses/statuses match CSV values. — verify: `pnpm vitest run test/advising/seed.test.ts` — evidence: `pnpm vitest run test/advising/seed.test.ts` → exit 0, 3 passed; second run stable at 8×13 budgets / 8×9 weights, 2 terms; the seed CSV is now tracked (`.gitignore` negations), so the command works on a clean clone.
- [x] AC-2 [backend]: When `prisma migrate dev` runs on a fresh DB, the `exam_data_foundation` migration applies with no drift and `prisma migrate status` is clean. — verify: `pnpm exec prisma migrate status` — evidence: `pnpm exec prisma migrate status` → exit 0, 10 migrations found, "Database schema is up to date!" (20261130064644_exam_data_foundation applied on local DB).
- [x] AC-3 [backend]: When a student saves a karname with a weak chapter outside that exam's budget scope, the API returns `{ ok: false, error: { code: "weak_chapter_out_of_scope" } }` and writes nothing. — verify: `pnpm vitest run src/modules/advising/application/exam-entry.test.ts` — evidence: `pnpm vitest run src/modules/advising/application/exam-entry.test.ts` → exit 0, 7 passed; out-of-scope chapter rejects with zero rows.
- [x] AC-4 [backend]: When a counselor or admin calls `saveExamResultAction`, it returns `forbidden` with zero writes. — verify: `pnpm vitest run src/modules/advising/application/exam-entry.test.ts` — evidence: `pnpm vitest run src/modules/advising/application/exam-entry.test.ts` → exit 0, 7 passed; counselor/admin/operator get `forbidden` with no store write.
- [x] AC-5 [backend]: When a karname for `(student, exam)` is saved twice, the second save updates the same rows (subject-row count unchanged). — verify: `pnpm vitest run test/advising/exam-data-integration.test.ts` — evidence: `pnpm vitest run test/advising/exam-data-integration.test.ts` → exit 0, 4 passed; same resultId, subject rows replaced (count 1).
- [x] AC-6 [backend]: When an exam is deleted, its budgets, weights, and results cascade; no orphan budget rows remain. — verify: `pnpm vitest run test/advising/exam-data-integration.test.ts` — evidence: `pnpm vitest run test/advising/exam-data-integration.test.ts` → exit 0, 4 passed; deleting an exam leaves zero budget/weight/result/subject rows.
- [x] AC-7 [backend]: When a non-`catalog:manage` session calls `saveExamBudgetAction`, it returns `forbidden` with zero writes. — verify: `pnpm vitest run src/modules/advising/application/exam-admin.test.ts` — evidence: `pnpm vitest run src/modules/advising/application/exam-admin.test.ts` → exit 0, 8 passed; student caller gets `forbidden` on budget/weights.
- [x] AC-8 [backend]: When the profile taraz quick-entry saves against a seeded occurrence, it still succeeds (legacy flow unbroken). — verify: `pnpm vitest run src/modules/advising/application/study-profile.test.ts` — evidence: `pnpm vitest run src/modules/advising/application/study-profile.test.ts` → exit 0, 10 passed; legacy taraz quick-entry unchanged.
- [x] AC-9 [ui]: When `test/architecture.test.ts` runs, the three new pages are gated in the exact matrix (`exam:read`, `grade:read`, `catalog:manage`) and nav links sync. — verify: `pnpm vitest run test/architecture.test.ts` — evidence: `pnpm vitest run test/architecture.test.ts` → exit 0, 14 passed; PAGE_GATES includes exams/grades/[examId]/terms and nav sync passes.
- [~] AC-10 [ui] [manual]: When the human runs `UI_MOCK=1 pnpm dev`, they can edit آبان ۱۵ budget rows as admin and enter a karname with weak-chapter multi-select as student, both saving with visible success; ترمیم student sees /grades. — verify: manual: demo per Stage UI checkpoint — reason: human approved the UI gate and waived the live demo in the Stage Backend handoff; `UI_MOCK=1` branch retained and the full gate is green.
- [x] AC-11: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` all exit 0. — verify: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` — evidence: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` → exit 0 (gate log /tmp/opencode/gate.log).

- [x] AC-12 [backend]: When the admin opens `/admin/catalog/exams`, occurrences appear in the «آزمون‌های دارای بودجه» section with a link to `/admin/catalog/exams/[examId]` (only `examDate != null` rows, newest first) and the legacy catalog table still renders. — verify: `pnpm vitest run src/modules/advising/application/exam-admin.test.ts` — evidence: `pnpm vitest run src/modules/advising/application/exam-admin.test.ts` → exit 0, 8 passed; listAll returns only `examDate != null` newest-first; legacy EXAM_CONFIG table still rendered.
- [x] AC-13 [backend]: When a school grade is saved with a term label that is not an active `Term` row, it returns `term_invalid` as a Persian field error with zero writes; the seeded «نوبت اول/دوم ۱۴۰۵–۱۴۰۶» labels validate. — verify: `pnpm vitest run src/modules/advising/application/school-grade.test.ts` — evidence: `pnpm vitest run src/modules/advising/application/school-grade.test.ts` → exit 0, 5 passed; unknown/retired label → `term_invalid`, zero rows; seeded labels accepted.
- [x] AC-14 [backend]: When an admin submits the F3 create form with publisher, title, grade, field, examDate and volume, an occurrence row is created with a unique derived `code` and appears in «آزمون‌های دارای بودجه»; a duplicate submission returns `code_conflict` with zero writes; non-`catalog:manage` callers get `forbidden`. — verify: `pnpm vitest run src/modules/advising/application/exam-admin.test.ts` — evidence: `pnpm vitest run src/modules/advising/application/exam-admin.test.ts` → exit 0, 8 passed; create→list with derived code, duplicate → `code_conflict` no write, non-manager → `forbidden`.
- [x] AC-15 [backend]: When F4 is applied, the gate suite passes with the legacy exam create/edit surface either deleted (`grep -rn "EXAM_CONFIG" src/` prints nothing) or retained with the reading dependency named in the PR/behavior doc — no Exam row or karname data deleted in either case. — verify: `pnpm vitest run test/architecture.test.ts && (grep -rn "EXAM_CONFIG" src/ || echo "legacy surface removed")` — evidence: `pnpm vitest run test/architecture.test.ts` → exit 0; `grep -rn "EXAM_CONFIG" src/` finds it retained, dependency (profile taraz + admin catalog authoring) named in `docs/behaviors/exam-data.md` and `src/modules/advising/application/exam-admin.test.ts` header; no data deleted.
- [x] AC-16 [backend]: When the create-occurrence form is submitted with a `publisher`, `grade` or `field` label that is missing or inactive in its DB catalog, the API returns a Persian `*_invalid` field error with zero writes; valid active labels pass. — verify: `pnpm vitest run src/modules/advising/application/exam-admin.test.ts` — evidence: `pnpm vitest run src/modules/advising/application/exam-admin.test.ts` → exit 0, 15 passed; `publisher_invalid`/`grade_invalid`/`field_invalid` thrown and occurrence count unchanged; options read from legacy `Exam` (publisher) + `Grade`/`Field` catalogs.
- [x] AC-17 [backend]: When occurrence metadata is edited on `/admin/catalog/exams/[examId]`, a field change that leaves an existing budget/weight subject outside the new field returns `exam_scope_conflict` (422, `field`) with zero writes; a compatible edit succeeds; publisher/title/grade/examDate/volume always save. — verify: `pnpm vitest run src/modules/advising/application/exam-admin.test.ts` — evidence: `pnpm vitest run src/modules/advising/application/exam-admin.test.ts` → exit 0, 15 passed; "updates occurrence metadata without touching budgets" and "rejects a field change that would orphan budget subjects" (field and rows unchanged after rejection).
- [x] AC-18 [backend]: When a budget row names a subject whose `fieldLabels` exclude the exam's field, the server rejects it with `subject_out_of_field`; the weak-chapter chapter scope only offers chapters with `field = exam.field` and grade per volume→grade. — verify: `pnpm vitest run src/modules/advising/application/exam-admin.test.ts src/modules/advising/application/exam-entry.test.ts` — evidence: same command → exit 0, 23 passed (15 + 8); editor subjects scoped to `exam.field`, out-of-field budget row → `subject_out_of_field`; `chaptersForExam` field+volume→grade coverage in `exam-entry.test.ts`.
- [x] AC-19 [ui]: When a student with grade «دوازدهم» + field «علوم تجربی» signs in, `/exams` and `/grades` are reachable via nav entries with data (200); when a counselor or admin opens them, they are redirected away; a profile-incomplete student sees the Persian `profile_incomplete` state on both pages. — verify: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/access-control.spec.ts -g "exam surfaces"` — evidence: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/access-control.spec.ts -g "exam surfaces" --workers=1` → exit 0, 4 passed (student reaches both pages and the `termim`/`both` form; `konkur` → NOT_ENABLED; incomplete profile → `exam-entry-profile-incomplete` + `grades-not-enabled`; counselor/admin redirected). Full suite: 23 passed, 3 skipped, 5 failed — all five are pre-existing stale specs documented in `README.md`.

- [x] AC-20 [backend]: When a student with saved karname results opens «کارنامه‌های ثبت‌شده» on /exams, the table lists only their own results (exam label + date, taraz, subject-row count, updated — newest updated first), «ویرایش» reopens the same form prefilled, and a failed read shows the honest error state; another student's rows never appear. — verify: `pnpm vitest run src/modules/advising/application/exam-entry.test.ts` — evidence: same command → exit 0, 11 passed; `listResults` is scoped by `actor.id` (`exam results history` tests: empty list, two students on the same exam each see only their own row, counselor → `forbidden`); the view renders `EXAMS.READ_FAILED` on a thrown read, `EXAMS.RESULTS_EMPTY` when empty, and the edit link is `/exams?exam=<id>` (existing `getExamEntry` prefill). E2E: `-g "exam surfaces" --workers=1` → exit 0, 4 passed with `exam-results` + `exam-results-empty` assertions.
- [x] AC-21 [backend]: When a ترمیم student opens «سابقهٔ نمرات» on /grades, the table lists their own saved grades across terms, «ویرایش» per row opens the form prefilled and saving upserts on `(student, term, subject)` with no duplicate row, and there is no delete action anywhere on the surface. — verify: `pnpm vitest run src/modules/advising/application/school-grade.test.ts` — evidence: same command → exit 0, 6 passed; "updates the same (student, term, subject) row" keeps `rows.length === 1` after a corrected score; `GetSchoolGradesUseCase` reads `getForStudent(actor.id)` so only the actor's rows return; the history table's «ویرایش» calls `form.setFieldsValue` with that row and `grep -n "delete\|حذف" grades.view.tsx exam-results-table.tsx` returns nothing (no delete control). E2E: `-g "exam surfaces" --workers=1` → exit 0, asserts `grades-empty` before the save and `grades-list` + an «ویرایش» button after.

## Contract: exam-data-foundation

- Signatures: the four ActionState contracts above; ports `ExamBudgetRepository.getForExam(examId) / replaceRows(examId, rows) / replaceWeights(examId, rows)`, `SchoolGradeRepository.upsert(input) / listByStudent(studentId)`, `StudentExamResultRepository.saveWithRows(input) / findEntryContext(examId) / listByStudent(studentId)`.
- Invariants: the 5 numbered invariants above, each one enforceable sentence, all server-side.
- Edge cases: the 6 listed above, each covered by a named test or honest UI state.
- review_level: full (migration + roles/authz + new DB logic — paired review and real execution expected; human confirms at plan gate).

## Manual Smoke Test Scenario

`UI_MOCK=1 pnpm dev` → login student (grade دوازدهم، تجربی) → /exams → pick «قلمچی ۱۲ تجربی — ۱۵ آبان ۱۴۰۵» → enter زیست ۳ percent ۴۲, غلط ۱۲/۳۵, نزده ۲, زمان «زیاد», weak chapters (2 from list) → save → success message and a «کارنامه‌های ثبت‌شده» row appears; «ویرایش» reopens the same form prefilled; save again → no duplicate row. Then /grades as a ترمیم student → add term row → success. — verify: manual: human performs the above and confirms states (AC-10)

## Open questions (returned to caller; plan proceeds on stated defaults)

1. percent `Int` (proposed) vs `Float` — karname-form samples are integers.
2. Karname entry student-only this phase (proposed); counselor entry later — caps make it additive.
3. Legacy publisher Exam rows: keep-and-hide (proposed) vs delete in a later cleanup migration.
4. `SchoolGrade.score Float` + `maxScore Int default 20` (proposed) — confirm ترمیم scale is /20 everywhere.
5. Volume→grade mapping (۱→دهم، ۲→یازدهم، ۳→دوازدهم) and seed examDate arithmetic — human spot-check at review.
6. Publisher catalog ownership (N1): new `ExamSource` catalog (admin-managed in the catalog kit) vs reusing the F4-retained legacy table as the publisher source — human decides when F4 executes; default = smallest new catalog if the legacy surface is removed.
