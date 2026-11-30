import { describe, expect, it } from "vitest";

import { examEntryMode } from "@/app/(advising)/exams/exam-entry.mode";

describe("exam entry mode", () => {
  it("is closed with no query string", () => {
    expect(examEntryMode({})).toBe("closed");
  });

  it("opens create for the add button or a picked exam", () => {
    expect(examEntryMode({ new: "1" })).toBe("create");
    expect(examEntryMode({ exam: "qalamchi-12tajrobi-1405-mehr03" })).toBe("create");
  });

  it("opens edit only when an exam and the edit flag are both present", () => {
    expect(examEntryMode({ exam: "e1", edit: "1" })).toBe("edit");
    expect(examEntryMode({ edit: "1" })).toBe("closed");
    expect(examEntryMode({ new: "1", edit: "1" })).toBe("create");
  });

  it("ignores non-1 edit values", () => {
    expect(examEntryMode({ exam: "e1", edit: "0" })).toBe("create");
  });
});
