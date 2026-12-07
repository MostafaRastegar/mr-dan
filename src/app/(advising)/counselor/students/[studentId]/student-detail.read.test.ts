/**
 * Student-detail read: one `GetStudentContextUseCase` call fills the unchanged
 * `StudentDetailData` shape; a failed supervision block stays `null` instead of
 * hiding as empty, and the ownership rejection propagates.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const advising = vi.hoisted(() => ({
  getStudentContext: { execute: vi.fn() },
  getProfile: { execute: vi.fn() },
}));

vi.mock("@/server/container", () => ({
  getContainer: () => ({ advising }),
}));

import { ForbiddenError, StudentNotOnboardedError } from "@/modules/advising/domain/errors";
import { readStudentDetail } from "./student-detail.read";

const actor = { id: "c1", role: "counselor" as const };
const studentId = "student-s";

const planView = { canWrite: true, student: { id: studentId } };
const homework = [{ id: "h1", title: "تمرین" }];
const homeworkBlock = {
  status: "ok" as const,
  data: { items: homework, page: 1, pageSize: 10, total: 1 },
};
const nutrition = { todayKey: "1404-09-10", energy: null, todayPlan: null };
const budget = { freeMinutes: 120, plans: [] };

function makeContext() {
  return {
    canWrite: true,
    goalType: "termim",
    plan: planView,
    exams: { status: "ok" as const, data: [] },
    grades: { status: "ok" as const, data: [] },
    weeklyHistory: { status: "ok" as const, data: [] },
    homework: homeworkBlock,
    nutrition: { status: "ok" as const, data: nutrition },
    freeTime: { status: "ok" as const, data: budget },
    examContexts: { status: "ok" as const, data: [] },
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  advising.getProfile.execute.mockResolvedValue({
    role: "student",
    onboardedAt: "2026-01-01T00:00:00.000Z",
  });
  advising.getStudentContext.execute.mockResolvedValue(makeContext());
});

describe("readStudentDetail", () => {
  it("maps one context view into the unchanged four-field shape", async () => {
    const detail = await readStudentDetail(actor, studentId);

    expect(Object.keys(detail).sort()).toEqual([
      "canWrite",
      "reviewRequests",
      "snapshot",
      "supervision",
      "view",
    ]);
    expect(detail.view).toBe(planView);
    expect(detail.canWrite).toBe(true);
    expect(detail.supervision).toEqual({ homework, nutrition, budget });
    expect(detail.snapshot).toEqual({
      canWrite: true,
      goalType: "termim",
      exams: { status: "ok", data: [] },
      grades: { status: "ok", data: [] },
      weeklyHistory: { status: "ok", data: [] },
    });
  });

  it("keeps the other blocks when one read fails", async () => {
    advising.getStudentContext.execute.mockResolvedValue({
      ...makeContext(),
      homework: { status: "failed" },
    });

    const detail = await readStudentDetail(actor, studentId);

    expect(detail.supervision).toEqual({
      homework: null,
      nutrition,
      budget,
    });
  });

  it("asks the context use case once for the requested student", async () => {
    await readStudentDetail(actor, studentId);

    expect(advising.getStudentContext.execute).toHaveBeenCalledTimes(1);
    expect(advising.getStudentContext.execute).toHaveBeenCalledWith({
      actor,
      studentId,
    });
  });

  it("propagates the ownership rejection without reading anything else", async () => {
    advising.getStudentContext.execute.mockRejectedValue(new ForbiddenError());

    await expect(readStudentDetail(actor, studentId)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it("refuses an un-onboarded student before the context read", async () => {
    advising.getProfile.execute.mockResolvedValue({
      role: "student",
      onboardedAt: null,
    });

    await expect(readStudentDetail(actor, studentId)).rejects.toBeInstanceOf(
      StudentNotOnboardedError,
    );
    expect(advising.getStudentContext.execute).not.toHaveBeenCalled();
  });
});
