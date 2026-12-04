/**
 * Dev-only (`UI_MOCK=1`) catalog admin read source.
 *
 * Reads come from demo fixtures (or the honest empty / fail states); writes
 * inherit the real Prisma repository so mutations are unchanged. The container
 * only wires this class outside production (`container.test.ts` guards that).
 */

import type {
  BookRow,
  Exam,
  Need,
} from "@/modules/advising/domain/models";
import type { PageQuery } from "@/modules/advising/domain/ports";
import type { Page } from "@/modules/advising/domain/models";
import {
  PrismaCatalogAdminRepository,
} from "@/modules/advising/infrastructure/prisma-catalog-admin-repository";
import {
  MOCK_CATALOG_FIELDS,
  MOCK_CATALOG_GRADES,
  MOCK_CATALOG_SUBJECTS,
  demoChapters,
  type MockReadOptions,
} from "./advising-reads";

const DEMO_BOOKS: readonly BookRow[] = [
  {
    id: "book-1",
    slug: "zist-12",
    title: "زیست‌شناسی دوازدهم",
    author: "گروه مؤلفان",
    fieldLabel: "علوم تجربی",
    codes: ["balanced", "low_activity"],
    active: true,
    sortOrder: 0,
  },
  {
    id: "book-2",
    slug: "riazi-11",
    title: "ریاضی یازدهم",
    author: "گروه مؤلفان",
    fieldLabel: "ریاضی فیزیک",
    codes: ["heavy_workload"],
    active: false,
    sortOrder: 1,
  },
];

const DEMO_NEEDS: readonly Need[] = [
  { id: "need-1", code: "focus", label: "تمرکز", active: true },
  { id: "need-2", code: "motivation", label: "انگیزه", active: true },
];

const DEMO_EXAMS: readonly Exam[] = [
  { id: "exam-1", code: "ghalamchi", label: "قلمچی", active: true },
  { id: "exam-2", code: "gomaneh", label: "گزینه دو", active: true },
];

function pageOf<T>(rows: readonly T[], query: PageQuery): Page<T> {
  const start = (query.page - 1) * query.pageSize;
  return {
    items: rows.slice(start, start + query.pageSize),
    page: query.page,
    pageSize: query.pageSize,
    total: rows.length,
  };
}

class MockCatalogAdminRepository extends PrismaCatalogAdminRepository {
  constructor(private readonly options: MockReadOptions = {}) {
    super();
  }

  override listFields(query: PageQuery) {
    return this.read(MOCK_CATALOG_FIELDS, query);
  }

  override listGrades(query: PageQuery) {
    return this.read(MOCK_CATALOG_GRADES, query);
  }

  override listSubjects(query: PageQuery) {
    return this.read(MOCK_CATALOG_SUBJECTS, query);
  }

  override listBooks(query: PageQuery) {
    return this.read(DEMO_BOOKS, query);
  }

  override listNeeds(query: PageQuery) {
    return this.read(DEMO_NEEDS, query);
  }

  override listExams(query: PageQuery) {
    return this.read(DEMO_EXAMS, query);
  }

  override listChapters(query: PageQuery) {
    return this.read(demoChapters(), query);
  }

  private async read<T>(rows: readonly T[], query: PageQuery): Promise<Page<T>> {
    if (this.options.fail) throw new Error("mock: catalog read failed");
    return pageOf(this.options.empty ? [] : rows, query);
  }
}

export function adminCatalogMock(
  options: MockReadOptions = {},
): PrismaCatalogAdminRepository {
  return new MockCatalogAdminRepository(options);
}
