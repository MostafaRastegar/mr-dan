import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireSessionUser, execute, saveExamResult } = vi.hoisted(() => ({
  requireSessionUser: vi.fn(),
  execute: vi.fn(),
  saveExamResult: vi.fn(),
}));

vi.mock("@/server/advising-guards", () => ({ requireSessionUser }));
vi.mock("@/server/container", () => ({
  getContainer: () => ({
    advising: {
      updateStudyProfile: { execute },
      saveExamResult: { execute: saveExamResult },
    },
  }),
}));

import { updateStudyProfileAction } from "./study-profile.actions";

function form(entries: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.set(key, value);
  return data;
}

beforeEach(() => {
  requireSessionUser.mockReset();
  execute.mockReset();
  saveExamResult.mockReset();
  requireSessionUser.mockResolvedValue({
    user: { id: "s1", role: "student" },
    token: "token",
  });
  execute.mockResolvedValue({ id: "s1" });
});

describe("updateStudyProfileAction", () => {
  it("AC-16: all seven occupied fields absent pass undefined (stored hours survive)", async () => {
    await updateStudyProfileAction(null, form({ schoolMode: "in_person" }));

    expect(execute).toHaveBeenCalledWith(
      expect.objectContaining({ otherOccupiedHours: undefined }),
    );
  });

  it("AC-16: one present occupied field forwards the full set (others zero)", async () => {
    await updateStudyProfileAction(null, form({ otherOccupied3: "2" }));

    expect(execute).toHaveBeenCalledWith(
      expect.objectContaining({ otherOccupiedHours: [0, 0, 0, 2, 0, 0, 0] }),
    );
  });
});
