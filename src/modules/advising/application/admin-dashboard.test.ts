import { describe, expect, it } from "vitest";

import {
  FAILED_INGESTION_LIMIT,
  GetAdminDashboardUseCase,
} from "@/modules/advising/application/admin-dashboard";
import type {
  AdminMetricsPort,
  SupervisionSnapshot,
} from "@/modules/advising/domain/ports";
import {
  InMemoryAdminMetrics,
  InMemoryRagStats,
  type AdminDashboardMockOptions,
} from "../../../../test/fakes/admin-dashboard";

function build(options: AdminDashboardMockOptions = {}) {
  return new GetAdminDashboardUseCase(
    new InMemoryAdminMetrics(options),
    new InMemoryRagStats(options),
  );
}

describe("GetAdminDashboardUseCase", () => {
  it("aggregates role and coverage and passes rag stats through untouched", async () => {
    const output = await build().execute();

    expect(output.usersByRole).toEqual({
      status: "ok",
      data: [
        { role: "student", count: 42 },
        { role: "counselor", count: 6 },
        { role: "admin", count: 2 },
        { role: "operator", count: 1 },
      ],
    });
    expect(output.coverage).toEqual({
      status: "ok",
      data: { students: 42, withExams: 30, withGrades: 18, withTests: 24 },
    });
    expect(output.rag).toEqual({
      status: "ok",
      data: {
        documents: 12,
        chunks: 348,
        conversations: 27,
        cache: { exact: 9, semantic: 4 },
        upstream: { postgres: "ok", chroma: "ok" },
      },
    });
    expect(output.supervision.status).toBe("ok");
    if (output.supervision.status === "ok") {
      expect(output.supervision.data.counselors.map((row) => row.id)).toEqual([
        "counselor-heavy",
        "counselor-mid",
        "counselor-light",
      ]);
    }
  });

  it("reports failed ingestion count and asks the port for the recent 5", async () => {
    let asked = 0;
    const fake = new InMemoryAdminMetrics();
    const metrics: AdminMetricsPort = {
      countUsersByRole: () => fake.countUsersByRole(),
      countStudentCoverage: () => fake.countStudentCoverage(),
      failedIngestionRuns: async (limit) => {
        asked = limit;
        return fake.failedIngestionRuns(limit);
      },
      readSupervisionSnapshot: () => fake.readSupervisionSnapshot(),
    };
    const output = await new GetAdminDashboardUseCase(
      metrics,
      new InMemoryRagStats(),
    ).execute();

    expect(asked).toBe(FAILED_INGESTION_LIMIT);
    expect(output.ingestion.status).toBe("ok");
    if (output.ingestion.status === "ok") {
      expect(output.ingestion.data.failedCount).toBe(7);
      expect(output.ingestion.data.recent).toHaveLength(FAILED_INGESTION_LIMIT);
    }
  });

  it("failed block keeps the other blocks rendered", async () => {
    const output = await build({ fail: true }).execute();

    expect(output.ingestion).toEqual({ status: "failed" });
    expect(output.usersByRole.status).toBe("ok");
    expect(output.coverage.status).toBe("ok");
    expect(output.rag.status).toBe("ok");
    expect(output.supervision.status).toBe("ok");
  });

  it("supervision failed block keeps the other blocks rendered", async () => {
    const output = await build({ failSupervision: true }).execute();

    expect(output.supervision).toEqual({ status: "failed" });
    expect(output.usersByRole.status).toBe("ok");
    expect(output.coverage.status).toBe("ok");
    expect(output.ingestion.status).toBe("ok");
    expect(output.rag.status).toBe("ok");
  });

  it("supervision gaps pass through the port counts, including the zero-counselor case", async () => {
    const supervision: SupervisionSnapshot = {
      studentsWithoutCounselor: 5,
      studentsWithoutPlan: 7,
      counselorsWithoutStudents: 0,
      counselors: [],
    };
    const output = await build({ supervision }).execute();

    expect(output.supervision).toEqual({ status: "ok", data: supervision });

    const empty = await build({ empty: true }).execute();
    expect(empty.supervision).toEqual({
      status: "ok",
      data: {
        studentsWithoutCounselor: 0,
        studentsWithoutPlan: 0,
        counselorsWithoutStudents: 0,
        counselors: [],
      },
    });
  });

  it("counselor table joins rows, sorts most students-without-plan first, and maps the overdue flag", async () => {
    const output = await build().execute();
    if (output.supervision.status !== "ok") throw new Error("unexpected state");

    expect(output.supervision.data.counselors.map((row) => row.id)).toEqual([
      "counselor-heavy",
      "counselor-mid",
      "counselor-light",
    ]);
    expect(output.supervision.data.counselors[0]).toEqual({
      id: "counselor-heavy",
      fullName: "مریم احمدی",
      studentCount: 12,
      studentsWithoutPlan: 7,
      hasOverdueHomework: true,
    });
    expect(
      output.supervision.data.counselors.find(
        (row) => row.id === "counselor-mid",
      )?.hasOverdueHomework,
    ).toBe(false);
  });

  it("counselor table breaks ties by roster size then Persian name", async () => {
    const supervision: SupervisionSnapshot = {
      studentsWithoutCounselor: 0,
      studentsWithoutPlan: 3,
      counselorsWithoutStudents: 0,
      counselors: [
        { id: "b", fullName: "ب", studentCount: 2, studentsWithoutPlan: 1, hasOverdueHomework: false },
        { id: "a", fullName: "الف", studentCount: 4, studentsWithoutPlan: 1, hasOverdueHomework: false },
        { id: "d", fullName: "د", studentCount: 1, studentsWithoutPlan: 0, hasOverdueHomework: false },
        { id: "c", fullName: "ج", studentCount: 1, studentsWithoutPlan: 0, hasOverdueHomework: false },
      ],
    };
    const output = await build({ supervision }).execute();
    if (output.supervision.status !== "ok") throw new Error("unexpected state");

    expect(output.supervision.data.counselors.map((row) => row.id)).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
  });

  it("reports all-zero counts for an empty DB, without failing a block", async () => {
    const output = await build({ empty: true }).execute();

    expect(output.usersByRole).toEqual({ status: "ok", data: [] });
    expect(output.coverage).toEqual({
      status: "ok",
      data: { students: 0, withExams: 0, withGrades: 0, withTests: 0 },
    });
    expect(output.ingestion).toEqual({
      status: "ok",
      data: { failedCount: 0, recent: [] },
    });
    expect(output.rag.status).toBe("ok");
    expect(output.supervision).toEqual({
      status: "ok",
      data: {
        studentsWithoutCounselor: 0,
        studentsWithoutPlan: 0,
        counselorsWithoutStudents: 0,
        counselors: [],
      },
    });
  });
});
