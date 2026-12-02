import { describe, expect, it } from "vitest";

import type { SupervisionCounselor } from "@/modules/advising/domain/ports";

import { matchesCounselorFilter } from "./admin-dashboard-table";

const ROW: SupervisionCounselor = {
  id: "counselor-1",
  fullName: "مریم احمدی",
  studentCount: 4,
  studentsWithoutPlan: 2,
  hasOverdueHomework: true,
};

describe("matchesCounselorFilter", () => {
  it("combines the name search with the three-way status", () => {
    expect(matchesCounselorFilter(ROW, { name: "", status: "all" })).toBe(true);
    expect(matchesCounselorFilter(ROW, { name: "مریم", status: "planless" })).toBe(
      true,
    );
    expect(matchesCounselorFilter(ROW, { name: " سارا ", status: "all" })).toBe(
      false,
    );
    expect(matchesCounselorFilter(ROW, { name: "مریم", status: "overdue" })).toBe(
      true,
    );
    expect(matchesCounselorFilter(ROW, { name: "مریم", status: "empty" })).toBe(
      false,
    );
    expect(
      matchesCounselorFilter(
        { ...ROW, studentsWithoutPlan: 0, hasOverdueHomework: false },
        { name: "", status: "planless" },
      ),
    ).toBe(false);
    expect(
      matchesCounselorFilter(
        { ...ROW, studentCount: 0, studentsWithoutPlan: 0, hasOverdueHomework: false },
        { name: "", status: "empty" },
      ),
    ).toBe(true);
  });
});
