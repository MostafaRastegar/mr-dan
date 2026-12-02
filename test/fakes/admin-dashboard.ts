/**
 * In-memory metrics + RAG stats for the `UI_MOCK=1` branch (UI gate only).
 *
 * The page and use case stay real; only the port adapters are swapped.
 * `empty` demos the honest empty states, `fail` demos one failed block
 * (ingestion) with the other three still rendering.
 */

import type { RagStatsReader } from "@/modules/advising/application/admin-dashboard";
import type {
  AdminMetricsPort,
  SupervisionQuery,
  SupervisionSnapshot,
} from "@/modules/advising/domain/ports";

export interface AdminDashboardMockOptions {
  /** `UI_MOCK_EMPTY=1`: all-zero metrics and no failed runs. */
  empty?: boolean;
  /** `UI_MOCK_FAIL=1`: the ingestion block fails, the rest render. */
  fail?: boolean;
  /** Supervision block failure demo (unit-only unless an env flag maps it). */
  failSupervision?: boolean;
  /** Override the supervision snapshot (unit tests). */
  supervision?: SupervisionSnapshot;
}

const HOUR = 3_600_000;
const BASE = new Date("2026-11-28T09:30:00.000Z");

const RECENT_FAILED = [
  { id: "run-demo-1", error: "chroma timeout", documentId: "doc-1" },
  { id: "run-demo-2", error: "embedding rate limited", documentId: "doc-2" },
  { id: "run-demo-3", error: "unpdf: encrypted file", documentId: null },
  { id: "run-demo-4", error: "chroma connect refused", documentId: "doc-3" },
  { id: "run-demo-5", error: "invalid utf-8 chunk", documentId: "doc-4" },
].map((run, index) => ({
  ...run,
  status: "failed",
  startedAt: new Date(BASE.getTime() - index * HOUR),
}));

const EMPTY_SUPERVISION: SupervisionSnapshot = {
  studentsWithoutCounselor: 0,
  studentsWithoutPlan: 0,
  counselorsWithoutStudents: 0,
  counselors: [],
};

/** Deliberately unsorted: the use case owns the contract sort. */
const SUPERVISION_DEMO: SupervisionSnapshot = {
  studentsWithoutCounselor: 5,
  studentsWithoutPlan: 12,
  counselorsWithoutStudents: 2,
  counselors: [
    {
      id: "counselor-light",
      fullName: "نگار کریمی",
      studentCount: 10,
      studentsWithoutPlan: 0,
      hasOverdueHomework: true,
    },
    {
      id: "counselor-heavy",
      fullName: "مریم احمدی",
      studentCount: 12,
      studentsWithoutPlan: 7,
      hasOverdueHomework: true,
    },
    {
      id: "counselor-mid",
      fullName: "سارا رضایی",
      studentCount: 8,
      studentsWithoutPlan: 4,
      hasOverdueHomework: false,
    },
  ],
};

export class InMemoryAdminMetrics implements AdminMetricsPort {
  constructor(private readonly options: AdminDashboardMockOptions = {}) {}

  async countUsersByRole() {
    if (this.options.empty) return [];
    return [
      { role: "student" as const, count: 42 },
      { role: "counselor" as const, count: 6 },
      { role: "admin" as const, count: 2 },
      { role: "operator" as const, count: 1 },
    ];
  }

  async countStudentCoverage() {
    if (this.options.empty) {
      return { students: 0, withExams: 0, withGrades: 0, withTests: 0 };
    }
    return { students: 42, withExams: 30, withGrades: 18, withTests: 24 };
  }

  async failedIngestionRuns(limit: number) {
    if (this.options.fail) throw new Error("mock: ingestion read failed");
    if (this.options.empty) return { failedCount: 0, recent: [] };
    return { failedCount: 7, recent: RECENT_FAILED.slice(0, limit) };
  }

  async readSupervisionSnapshot(query: SupervisionQuery) {
    if (this.options.failSupervision) {
      throw new Error("mock: supervision read failed");
    }
    if (this.options.empty) return EMPTY_SUPERVISION;
    const snapshot = this.options.supervision ?? SUPERVISION_DEMO;
    const needle = query.name.trim().toLowerCase();
    if (!needle) return snapshot;
    // The real adapter filters names DB-level; the fake mirrors that.
    return {
      ...snapshot,
      counselors: snapshot.counselors.filter((row) =>
        row.fullName.toLowerCase().includes(needle),
      ),
    };
  }
}

export class InMemoryRagStats implements RagStatsReader {
  constructor(private readonly options: AdminDashboardMockOptions = {}) {}

  async execute() {
    if (this.options.empty) {
      return {
        documents: 0,
        chunks: 0,
        conversations: 0,
        cache: { exact: 0, semantic: 0 },
        upstream: { postgres: "ok" as const, chroma: "ok" as const },
      };
    }
    return {
      documents: 12,
      chunks: 348,
      conversations: 27,
      cache: { exact: 9, semantic: 4 },
      upstream: { postgres: "ok" as const, chroma: "ok" as const },
    };
  }
}
