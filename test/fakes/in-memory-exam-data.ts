/**
 * In-memory exam-data store for the `UI_MOCK=1` branch (UI gate only).
 *
 * One store behind the exam-data and term ports. Plain classes, no vitest import,
 * so `src/server/container.ts` can import it. Deleted at the backend stage.
 */

import type {
  ExamBudgetRow,
  ExamBudgetRowInput,
  ExamChapterOption,
  ExamContext,
  ExamOccurrence,
  ExamResultDetail,
  ExamResultRecord,
  ExamResultSummary,
  ExamSubjectResultRow,
  ExamWeight,
  Page,
  SchoolGradeRow,
  Term,
} from "@/modules/advising/domain/models";
import type {
  ExamBudgetRepositoryPort,
  ExamEntryRepositoryPort,
  CatalogListQuery,
  SchoolGradeRepositoryPort,
  TermRepositoryPort,
} from "@/modules/advising/domain/ports";

const FIELD = "علوم تجربی";
const GRADE = "دوازدهم";

const OCCURRENCES: readonly { code: string; label: string; date: string }[] = [
  { code: "mehr03", label: "قلمچی ۱۲ تجربی — ۳ مهر ۱۴۰۵", date: "2026-09-25" },
  { code: "mehr10", label: "قلمچی ۱۲ تجربی — ۱۰ مهر ۱۴۰۵", date: "2026-10-02" },
  { code: "mehr17", label: "قلمچی ۱۲ تجربی — ۱۷ مهر ۱۴۰۵", date: "2026-10-09" },
  { code: "aban01", label: "قلمچی ۱۲ تجربی — ۱ آبان ۱۴۰۵", date: "2026-10-23" },
  { code: "aban15", label: "قلمچی ۱۲ تجربی — ۱۵ آبان ۱۴۰۵", date: "2026-11-06" },
  { code: "aban29", label: "قلمچی ۱۲ تجربی — ۲۹ آبان ۱۴۰۵", date: "2026-11-20" },
  { code: "azar13", label: "قلمچی ۱۲ تجربی — ۱۳ آذر ۱۴۰۵", date: "2026-12-04" },
  { code: "azar20", label: "قلمچی ۱۲ تجربی — ۲۰ آذر ۱۴۰۵", date: "2026-12-11" },
];

const BUDGET_TEMPLATE: readonly Omit<ExamBudgetRowInput, "topic">[] = [
  { subject: "zist", volume: 1, kind: "foundation", pagesFrom: 1, pagesTo: 40, status: "confirmed" },
  { subject: "zist", volume: 2, kind: "foundation", pagesFrom: 1, pagesTo: 30, status: "confirmed" },
  { subject: "zist", volume: 3, kind: "budget", pagesFrom: 31, pagesTo: 70, status: "confirmed" },
  { subject: "shimi", volume: 1, kind: "foundation", pagesFrom: 1, pagesTo: 25, status: "confirmed" },
  { subject: "shimi", volume: 2, kind: "foundation", pagesFrom: 1, pagesTo: 30, status: "needs_review" },
  { subject: "shimi", volume: 3, kind: "budget", pagesFrom: 31, pagesTo: 60, status: "confirmed" },
  { subject: "fizik", volume: 1, kind: "foundation", pagesFrom: 1, pagesTo: 20, status: "confirmed" },
  { subject: "fizik", volume: 2, kind: "foundation", pagesFrom: 1, pagesTo: 24, status: "needs_review" },
  { subject: "riazi", volume: 1, kind: "foundation", pagesFrom: 1, pagesTo: 20, status: "confirmed" },
  { subject: "riazi", volume: 2, kind: "foundation", pagesFrom: 1, pagesTo: 22, status: "confirmed" },
  { subject: "farsi", volume: null, kind: "budget", pagesFrom: 1, pagesTo: 30, status: "confirmed" },
  { subject: "arabic", volume: null, kind: "budget", pagesFrom: 1, pagesTo: 20, status: "needs_review" },
  { subject: "zamin", volume: null, kind: "budget", pagesFrom: null, pagesTo: null, status: "needs_review" },
];

const WEIGHTS: readonly ExamWeight[] = [
  { subject: "zist", weight: 5 },
  { subject: "shimi", weight: 4 },
  { subject: "fizik", weight: 3 },
  { subject: "riazi", weight: 3 },
  { subject: "zamin", weight: 2 },
  { subject: "farsi", weight: 1 },
  { subject: "arabic", weight: 1 },
  { subject: "dini", weight: 1 },
  { subject: "english", weight: 1 },
];

const CHAPTERS: readonly ExamChapterOption[] = [
  { id: "zist-10-1", subject: "zist", grade: "دهم", title: "دنیای زنده" },
  { id: "zist-10-2", subject: "zist", grade: "دهم", title: "گوارش و جذب مواد" },
  { id: "zist-11-1", subject: "zist", grade: "یازدهم", title: "تنظیم عصبی" },
  { id: "zist-11-2", subject: "zist", grade: "یازدهم", title: "حواس" },
  { id: "zist-12-1", subject: "zist", grade: "دوازدهم", title: "مولکول‌های اطلاعاتی" },
  { id: "zist-12-2", subject: "zist", grade: "دوازدهم", title: "جریان اطلاعات در یاخته" },
  { id: "shimi-10-1", subject: "shimi", grade: "دهم", title: "کیهان زادگاه الفبای هستی" },
  { id: "shimi-11-1", subject: "shimi", grade: "یازدهم", title: "قدر هدایای زمینی" },
  { id: "shimi-12-1", subject: "shimi", grade: "دوازدهم", title: "مولکول‌ها در خدمت تندرستی" },
  { id: "fizik-10-1", subject: "fizik", grade: "دهم", title: "فیزیک و اندازه‌گیری" },
  { id: "fizik-11-1", subject: "fizik", grade: "یازدهم", title: "الکتریسیته ساکن" },
  { id: "riazi-10-1", subject: "riazi", grade: "دهم", title: "مجموعه، الگو و دنباله" },
  { id: "riazi-11-1", subject: "riazi", grade: "یازدهم", title: "هندسه تحلیلی" },
  { id: "farsi-12-1", subject: "farsi", grade: "دوازدهم", title: "شکر نعمت" },
  { id: "arabic-12-1", subject: "arabic", grade: "دوازدهم", title: "الدرس الاول" },
  { id: "zamin-12-1", subject: "zamin", grade: "دوازدهم", title: "آفرینش کیهان" },
];

const TERMS: readonly Term[] = [
  { id: "term-1", label: "نوبت اول ۱۴۰۵–۱۴۰۶", active: true },
  { id: "term-2", label: "نوبت دوم ۱۴۰۵–۱۴۰۶", active: true },
  { id: "term-3", label: "نوبت اول ۱۴۰۴–۱۴۰۵", active: false },
];

const occurrenceId = (code: string) => `qalamchi-12tajrobi-1405-${code}`;

function seededOccurrences(): ExamOccurrence[] {
  return OCCURRENCES.map((row) => ({
    id: occurrenceId(row.code),
    code: occurrenceId(row.code),
    label: row.label,
    grade: GRADE,
    field: FIELD,
    examDate: new Date(`${row.date}T00:00:00.000Z`),
    publisher: "قلمچی",
    volume: null,
  }));
}

export class InMemoryExamData
  implements
    ExamBudgetRepositoryPort,
    ExamEntryRepositoryPort,
    SchoolGradeRepositoryPort,
    TermRepositoryPort
{
  private readonly occurrences = seededOccurrences();
  private readonly budgetByExam = new Map<string, ExamBudgetRow[]>();
  private readonly weightsByExam = new Map<string, ExamWeight[]>();
  private readonly results = new Map<string, ExamResultRecord>();
  private readonly grades = new Map<string, SchoolGradeRow>();
  private readonly goalTypes = new Map<string, string>();
  private readonly terms = new Map<string, Term>(TERMS.map((row) => [row.id, { ...row }]));
  private seq = 0;

  constructor() {
    for (const exam of this.occurrences) {
      this.budgetByExam.set(
        exam.id,
        BUDGET_TEMPLATE.map((row, index) => ({
          ...row,
          id: this.nextId("budget"),
          topic: null,
          sortOrder: index,
        })),
      );
      this.weightsByExam.set(exam.id, WEIGHTS.map((row) => ({ ...row })));
    }
  }

  setGoalType(studentId: string, goalType: string): void {
    this.goalTypes.set(studentId, goalType);
  }

  chapters(): ExamChapterOption[] {
    return CHAPTERS.map((row) => ({ ...row }));
  }

  // ExamBudgetRepositoryPort

  async listOccurrences(input: {
    grade: string;
    field: string;
  }): Promise<ExamOccurrence[]> {
    void input;
    // Mock: the demo student must see the seed regardless of exact label
    // spelling; the grade/field invariant is enforced in Stage Backend.
    return this.occurrences
      .filter((row) => row.examDate !== null)
      .sort((a, b) => (b.examDate?.getTime() ?? 0) - (a.examDate?.getTime() ?? 0));
  }

  async listAll(): Promise<ExamOccurrence[]> {
    return [...this.occurrences].sort(
      (a, b) => (b.examDate?.getTime() ?? 0) - (a.examDate?.getTime() ?? 0),
    );
  }

  async listPublisherLabels(): Promise<string[]> {
    return ["قلمچی", "گزینه دو", "گاج", "سنجش"];
  }

  async findOccurrenceByCode(code: string): Promise<ExamOccurrence | null> {
    return this.occurrences.find((row) => row.code === code) ?? null;
  }

  async createOccurrence(input: {
    code: string;
    label: string;
    publisher: string;
    grade: string;
    field: string;
    examDate: Date;
    volume: number | null;
  }): Promise<ExamOccurrence> {
    const exam: ExamOccurrence = {
      id: this.nextId("exam"),
      code: input.code,
      label: input.label,
      grade: input.grade,
      field: input.field,
      examDate: input.examDate,
      publisher: input.publisher,
      volume: input.volume,
    };
    this.occurrences.push(exam);
    return exam;
  }

  async updateOccurrence(
    examId: string,
    input: {
      label: string;
      publisher: string;
      grade: string;
      field: string;
      examDate: Date;
      volume: number | null;
    },
  ): Promise<ExamOccurrence> {
    const index = this.occurrences.findIndex((row) => row.id === examId);
    if (index < 0) throw new Error("exam not found");
    const next: ExamOccurrence = { ...this.occurrences[index], ...input };
    this.occurrences[index] = next;
    return next;
  }

  async getForExam(examId: string): Promise<{
    exam: ExamOccurrence;
    budgets: ExamBudgetRow[];
    weights: ExamWeight[];
  } | null> {
    const exam = this.occurrences.find((row) => row.id === examId);
    if (!exam) return null;
    return {
      exam,
      budgets: [...(this.budgetByExam.get(examId) ?? [])],
      weights: [...(this.weightsByExam.get(examId) ?? [])],
    };
  }

  async listForExams(examIds: readonly string[]): Promise<ExamContext[]> {
    const wanted = new Set(examIds);
    return this.occurrences
      .filter((exam) => wanted.has(exam.id))
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((exam) => ({
        examId: exam.id,
        budgets: [...(this.budgetByExam.get(exam.id) ?? [])],
        weights: [...(this.weightsByExam.get(exam.id) ?? [])],
      }));
  }

  async replaceRows(
    examId: string,
    rows: readonly ExamBudgetRowInput[],
  ): Promise<ExamBudgetRow[]> {
    const next = rows.map((row, index) => ({
      ...row,
      id: this.nextId("budget"),
      sortOrder: index,
    }));
    this.budgetByExam.set(examId, next);
    return [...next];
  }

  async replaceWeights(
    examId: string,
    weights: readonly ExamWeight[],
  ): Promise<ExamWeight[]> {
    const next = weights.map((row) => ({ ...row }));
    this.weightsByExam.set(examId, next);
    return [...next];
  }

  // ExamEntryRepositoryPort

  async listResults(
    studentId: string,
    query?: {
      q?: string;
      status?: "withSubjects" | "totalsOnly";
    },
  ): Promise<ExamResultSummary[]> {
    const prefix = `${studentId}:`;
    const needle = query?.q?.toLowerCase();
    return [...this.results.entries()]
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, result]) => {
        const examId = key.slice(prefix.length);
        const exam = this.occurrences.find((row) => row.id === examId);
        return {
          examId,
          examLabel: exam?.label ?? examId,
          examDate: exam?.examDate ?? null,
          taraz: result.taraz,
          subjectCount: result.rows.length,
          updatedAt: new Date(),
        };
      })
      .filter(
        (row) => !needle || row.examLabel.toLowerCase().includes(needle),
      )
      .filter((row) => {
        if (query?.status === "withSubjects") return row.subjectCount > 0;
        if (query?.status === "totalsOnly") return row.subjectCount === 0;
        return true;
      })
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }

  async listResultsWithRows(studentId: string): Promise<ExamResultDetail[]> {
    const prefix = `${studentId}:`;
    return [...this.results.entries()]
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, result]) => {
        const examId = key.slice(prefix.length);
        const exam = this.occurrences.find((row) => row.id === examId);
        return {
          examId,
          examLabel: exam?.label ?? examId,
          examDate: exam?.examDate ?? null,
          taraz: result.taraz,
          subjectCount: result.rows.length,
          updatedAt: new Date(),
          note: result.note,
          rows: result.rows.map((row) => ({
            ...row,
            weakChapterIds: [...row.weakChapterIds],
          })),
        };
      });
  }

  async findResult(input: {
    studentId: string;
    examId: string;
  }): Promise<ExamResultRecord | null> {
    return this.results.get(`${input.studentId}:${input.examId}`) ?? null;
  }

  async saveResult(input: {
    studentId: string;
    examId: string;
    taraz: number;
    note: string | null;
    rows: readonly ExamSubjectResultRow[];
  }): Promise<{ resultId: string }> {
    const key = `${input.studentId}:${input.examId}`;
    const rows = input.rows.map((row) => ({
      ...row,
      weakChapterIds: [...row.weakChapterIds],
    }));
    this.results.set(key, { taraz: input.taraz, note: input.note, rows });
    return { resultId: key };
  }

  // SchoolGradeRepositoryPort

  async getForStudent(
    studentId: string,
    query?: { subject?: string; status?: "pass" | "fail" },
  ): Promise<{
    goalType: string | null;
    rows: SchoolGradeRow[];
  }> {
    return {
      goalType: this.goalTypes.get(studentId) ?? "both",
      rows: [...this.grades.values()]
        .filter((row) => row.id.startsWith(`${studentId}:`))
        .filter((row) => !query?.subject || row.subject === query.subject)
        .filter((row) => {
          if (!query?.status) return true;
          const passed = row.score * 2 >= row.maxScore;
          return query.status === "pass" ? passed : !passed;
        })
        .sort((a, b) => a.subject.localeCompare(b.subject)),
    };
  }

  async upsert(input: {
    studentId: string;
    term: string;
    subject: string;
    score: number;
    maxScore: number;
  }): Promise<SchoolGradeRow> {
    const key = `${input.studentId}:${input.term}:${input.subject}`;
    const row: SchoolGradeRow = {
      id: key,
      term: input.term,
      subject: input.subject,
      score: input.score,
      maxScore: input.maxScore,
      updatedAt: new Date(),
    };
    this.grades.set(key, row);
    return row;
  }

  // TermRepositoryPort

  async listActiveTerms(): Promise<Term[]> {
    return [...this.terms.values()]
      .filter((row) => row.active)
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  async listTerms(query: CatalogListQuery): Promise<Page<Term>> {
    const needle = query.q?.toLowerCase();
    const rows = [...this.terms.values()]
      .filter(
        (row) => query.active === undefined || row.active === query.active,
      )
      .filter((row) => !needle || row.label.toLowerCase().includes(needle))
      .sort((a, b) => a.id.localeCompare(b.id));
    const start = (query.page - 1) * query.pageSize;
    return {
      items: rows.slice(start, start + query.pageSize),
      page: query.page,
      pageSize: query.pageSize,
      total: rows.length,
    };
  }

  async findTermByLabel(label: string): Promise<Term | null> {
    return (
      [...this.terms.values()].find((row) => row.label === label) ?? null
    );
  }

  async upsertTerm(input: { id?: string; label: string }): Promise<Term> {
    if (input.id) {
      const row = this.terms.get(input.id);
      if (!row) throw new Error("term not found");
      const next = { ...row, label: input.label };
      this.terms.set(input.id, next);
      return next;
    }
    const row: Term = {
      id: this.nextId("term"),
      label: input.label,
      active: true,
    };
    this.terms.set(row.id, row);
    return row;
  }

  async retireTerm(id: string): Promise<void> {
    this.setTermActive(id, false);
  }

  async reactivateTerm(id: string): Promise<void> {
    this.setTermActive(id, true);
  }

  private setTermActive(id: string, active: boolean): void {
    const row = this.terms.get(id);
    if (!row) throw new Error("term not found");
    this.terms.set(id, { ...row, active });
  }

  private nextId(prefix: string): string {
    this.seq += 1;
    return `${prefix}-${this.seq}`;
  }
}
