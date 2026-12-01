/**
 * Student-detail read: the counselor-of-record gets the same read-only
 * homework/nutrition/budget blocks as the admin supervisor, each scoped to the
 * requested student, and a failed block stays `null` instead of hiding as empty.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const advising = vi.hoisted(() => ({
  getStudentStudyPlan: { execute: vi.fn() },
  getStudentSnapshot: { execute: vi.fn() },
  listHomework: { execute: vi.fn() },
  getNutritionOverview: { execute: vi.fn() },
  getDayBudget: { execute: vi.fn() },
}));

vi.mock("@/server/container", () => ({
  getContainer: () => ({ advising }),
}));

import { ForbiddenError } from "@/modules/advising/domain/errors";
import { readStudentDetail } from "./student-detail.read";

const actor = { id: "c1", role: "counselor" as const };
const studentId = "student-s";

const view = { canWrite: true, student: { id: studentId } };
const nutrition = { todayKey: "1404-09-10", energy: null, todayPlan: null };
const budget = { freeMinutes: 120, plans: [] };
const homework = [{ id: "h1", title: "تمرین" }];

beforeEach(() => {
  vi.resetAllMocks();
  advising.getStudentStudyPlan.execute.mockResolvedValue(view);
  advising.getStudentSnapshot.execute.mockResolvedValue({ goalType: "termim" });
  advising.listHomework.execute.mockResolvedValue({ items: homework });
  advising.getNutritionOverview.execute.mockResolvedValue(nutrition);
  advising.getDayBudget.execute.mockResolvedValue(budget);
});

describe("readStudentDetail", () => {
  it("gives a counselor-of-record all three read-only blocks", async () => {
    const detail = await readStudentDetail(actor, studentId);

    expect(detail.supervision).toEqual({ homework, nutrition, budget });
    expect(detail.canWrite).toBe(true);
  });

  it("keeps the other blocks when one read fails", async () => {
    advising.listHomework.execute.mockRejectedValue(new Error("db down"));

    const detail = await readStudentDetail(actor, studentId);

    expect(detail.supervision).toEqual({
      homework: null,
      nutrition,
      budget,
    });
  });

  it("scopes every block read to the requested student", async () => {
    await readStudentDetail(actor, studentId);

    expect(advising.listHomework.execute).toHaveBeenCalledWith({
      actor,
      studentId,
    });
    expect(advising.getNutritionOverview.execute).toHaveBeenCalledWith({
      actor,
      studentId,
    });
    expect(advising.getDayBudget.execute).toHaveBeenCalledWith(
      expect.objectContaining({ actor, studentId }),
    );
  });

  it("stops before any block read when the ownership rail rejects", async () => {
    advising.getStudentStudyPlan.execute.mockRejectedValue(
      new ForbiddenError(),
    );

    await expect(readStudentDetail(actor, studentId)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(advising.listHomework.execute).not.toHaveBeenCalled();
  });
});
