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
import type { CatalogListQuery } from "@/modules/advising/domain/ports";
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

function pageOf<T extends { active: boolean }>(
  rows: readonly T[],
  query: CatalogListQuery,
  text: (row: T) => string,
): Page<T> {
  const needle = query.q?.toLowerCase();
  const filtered = rows
    .filter((row) => query.active === undefined || row.active === query.active)
    .filter((row) => !needle || text(row).toLowerCase().includes(needle));
  const start = (query.page - 1) * query.pageSize;
  return {
    items: filtered.slice(start, start + query.pageSize),
    page: query.page,
    pageSize: query.pageSize,
    total: filtered.length,
  };
}

class MockCatalogAdminRepository extends PrismaCatalogAdminRepository {
  constructor(private readonly options: MockReadOptions = {}) {
    super();
  }

  override listFields(query: CatalogListQuery) {
    return this.read(MOCK_CATALOG_FIELDS, query, (row) => row.label);
  }

  override listGrades(query: CatalogListQuery) {
    return this.read(MOCK_CATALOG_GRADES, query, (row) => row.label);
  }

  override listSubjects(query: CatalogListQuery) {
    return this.read(MOCK_CATALOG_SUBJECTS, query, (row) => row.label);
  }

  override listBooks(query: CatalogListQuery) {
    return this.read(DEMO_BOOKS, query, (row) => row.title);
  }

  override listNeeds(query: CatalogListQuery) {
    return this.read(DEMO_NEEDS, query, (row) => row.label);
  }

  override listExams(query: CatalogListQuery) {
    return this.read(DEMO_EXAMS, query, (row) => row.label);
  }

  override listChapters(query: CatalogListQuery) {
    return this.read(demoChapters(), query, (row) => row.title);
  }

  private async read<T extends { active: boolean }>(
    rows: readonly T[],
    query: CatalogListQuery,
    text: (row: T) => string,
  ): Promise<Page<T>> {
    if (this.options.fail) throw new Error("mock: catalog read failed");
    return pageOf(this.options.empty ? [] : rows, query, text);
  }
}

export function adminCatalogMock(
  options: MockReadOptions = {},
): PrismaCatalogAdminRepository {
  return new MockCatalogAdminRepository(options);
}
