import { describe, expect, it } from "vitest";

import type {
  StudentAlert,
  StudentAlertRow,
  StudentAlertSignal,
} from "@/modules/advising/application/counselor-dashboard";
import type { StudentSummary } from "@/modules/advising/domain/models";
import {
  EMPTY_FILTERS,
  applyAlertFilters,
  applyFilters,
  buildFilterUrl,
  compareSignal,
  cellState,
  filterRows,
  gradeOptions,
  matchesAlertFilter,
  matchesGrade,
  matchesStatus,
  parseStatus,
  readFilters,
  signalCount,
  sortRows,
  summarize,
  toAlertFilters,
} from "@/modules/advising/presentation/counselor-dashboard-table";

function student(id: string, fullName: string, grade: string | null = "دوازدهم"): StudentSummary {
  return {
    id,
    username: id,
    fullName,
    grade,
    fieldOfStudy: "علوم تجربی",
    schoolName: null,
    groupId: null,
    groupName: null,
    counselorId: "counselor-1",
  };
}

function row(
  id: string,
  fullName: string,
  alerts: Partial<Record<StudentAlertSignal, number>> = {},
  blockFailed = false,
  grade: string | null = "دوازدهم",
): StudentAlertRow {
  const built: StudentAlert[] = Object.entries(alerts).map(
    ([signal, count]) => ({
      signal: signal as StudentAlertSignal,
      count: count ?? 1,
      label: `label ${signal}`,
    }),
  );
  return {
    student: student(id, fullName, grade),
    alerts: built,
    blockFailed,
  };
}

const BEHIND = row("1", "سارا محمدی", { S1: 2, S2: 1, S3: 1, S4: 60 });
const NO_PLAN = row("2", "رضا کریمی", { S5: 1 });
const HEALTHY = row("3", "نیلوفر احمدی");
const FAILED = row("4", "امیر رضایی", {}, true);

describe("counselor dashboard table helpers", () => {
  it("each alert column filter keeps the matching rows (دارد / ندارد)", () => {
    const all = row("5", "همه سیگنال‌ها", {
      S1: 1,
      S2: 1,
      S3: 1,
      S4: 1,
      S5: 1,
    });
    const none = row("6", "بدون سیگنال");

    for (const signal of ["S1", "S2", "S3", "S4", "S5"] as const) {
      expect(matchesAlertFilter(all, signal, ["has"])).toBe(true);
      expect(matchesAlertFilter(none, signal, ["has"])).toBe(false);
      expect(matchesAlertFilter(none, signal, ["none"])).toBe(true);
      expect(matchesAlertFilter(all, signal, ["none"])).toBe(false);
      // no selection keeps everything; both values OR together
      expect(matchesAlertFilter(none, signal, [])).toBe(true);
      expect(matchesAlertFilter(all, signal, ["none", "has"])).toBe(true);
    }
    expect(signalCount(all, "S4")).toBe(1);
    expect(signalCount(HEALTHY, "S4")).toBe(0);
    expect(FAILED.alerts).toHaveLength(0);
  });

  it("column filter state ANDs signals and drops unknown values", () => {
    const state = toAlertFilters({
      S1: ["has"],
      S4: ["has"],
      S5: ["مزخرف"],
      extra: ["has"],
    });

    expect(state).toEqual({ S1: ["has"], S4: ["has"] });
    expect(
      applyAlertFilters([BEHIND, NO_PLAN, HEALTHY], state).map(
        (entry) => entry.student.id,
      ),
    ).toEqual([BEHIND.student.id]);
    expect(
      applyAlertFilters([BEHIND, NO_PLAN, HEALTHY], { S5: ["none"] }).map(
        (entry) => entry.student.id,
      ),
    ).toEqual([BEHIND.student.id, HEALTHY.student.id]);
    expect(applyAlertFilters([BEHIND, NO_PLAN], {})).toHaveLength(2);
  });

  it("name search narrows rows on the trimmed name", () => {
    const rows = [BEHIND, NO_PLAN, HEALTHY];

    expect(filterRows(rows, "سارا")).toEqual([BEHIND]);
    expect(filterRows(rows, "  رضا  ")).toEqual([NO_PLAN]);
    expect(filterRows(rows, "")).toHaveLength(3);
    expect(filterRows(rows, "ناموجود")).toEqual([]);
  });

  it("sort puts the most alerts first and breaks ties by name", () => {
    const tiedA = row("a", "بهرام", { S5: 1 });
    const tiedB = row("b", "آرش", { S5: 1 });

    expect(
      sortRows([NO_PLAN, BEHIND, tiedA, tiedB], "alerts").map(
        (entry) => entry.student.id,
      ),
    ).toEqual(["1", "b", "a", "2"]);
    expect(
      sortRows([NO_PLAN, BEHIND, HEALTHY], "name").map(
        (entry) => entry.student.fullName,
      ),
    ).toEqual(["رضا کریمی", "سارا محمدی", "نیلوفر احمدی"]);
  });

  it("sorts by one signal column's own count", () => {
    const ordered = [HEALTHY, NO_PLAN, BEHIND].sort(compareSignal("S4"));
    expect(ordered.map((entry) => entry.student.id)).toEqual(["3", "2", "1"]);
  });

  it("overview summary counts students, alerted rows, no-plan rows and signal totals", () => {
    const summary = summarize([BEHIND, NO_PLAN, HEALTHY, FAILED]);

    expect(summary.students).toBe(4);
    expect(summary.alerted).toBe(2);
    expect(summary.withoutPlan).toBe(1);
    expect(summary.bySignal).toEqual({ S1: 2, S2: 1, S3: 1, S4: 60, S5: 1 });
  });

  it("status filter parses the URL and narrows rows", () => {
    expect(parseStatus("any")).toBe("any");
    expect(parseStatus("none")).toBe("none");
    expect(parseStatus("S3")).toBe("S3");
    expect(parseStatus("bogus")).toBe("");
    expect(parseStatus(undefined)).toBe("");
    expect(readFilters({ q: " سارا ", status: "S5", grade: "دهم" })).toEqual({
      q: " سارا ",
      status: "S5",
      grade: "دهم",
      sort: "",
      order: "desc",
    });
    expect(readFilters({ sort: "name", order: "asc" })).toMatchObject({
      sort: "name",
      order: "asc",
    });
    // Untrusted URL input degrades to the default sort.
    expect(readFilters({ sort: "bogus", order: "sideways" })).toMatchObject({
      sort: "",
      order: "desc",
    });
    expect(readFilters({})).toEqual(EMPTY_FILTERS);

    const rows = [BEHIND, NO_PLAN, HEALTHY, FAILED];
    expect(
      applyFilters(rows, { ...EMPTY_FILTERS, status: "any" }).map(
        (entry) => entry.student.id,
      ),
    ).toEqual(["1", "2"]);
    expect(
      applyFilters(rows, { ...EMPTY_FILTERS, status: "none" }).map(
        (entry) => entry.student.id,
      ),
    ).toEqual(["3", "4"]);
    expect(
      applyFilters(rows, { ...EMPTY_FILTERS, status: "S4" }).map(
        (entry) => entry.student.id,
      ),
    ).toEqual(["1"]);
    expect(matchesStatus(FAILED, "any")).toBe(false);
  });

  it("grade filter narrows rows, ignores null grades and offers sorted options", () => {
    const tenth = row("7", "زهرا موسوی", {}, false, "دهم");
    const eleventh = row("8", "علی نادری", {}, false, "یازدهم");
    const noGrade = row("9", "بی‌پایه", {}, false, null);
    const rows = [BEHIND, tenth, eleventh, noGrade];

    expect(matchesGrade(tenth, "دهم")).toBe(true);
    expect(matchesGrade(tenth, "یازدهم")).toBe(false);
    expect(matchesGrade(noGrade, "")).toBe(true);
    expect(matchesGrade(noGrade, "دهم")).toBe(false);
    expect(
      applyFilters(rows, { ...EMPTY_FILTERS, grade: "دهم" }).map(
        (entry) => entry.student.id,
      ),
    ).toEqual(["7"]);
    expect(
      applyFilters(rows, { ...EMPTY_FILTERS, grade: "دهم", status: "S1" }),
    ).toEqual([]);

    const options = gradeOptions(rows);
    expect(options).toHaveLength(3);
    expect(options).toEqual(
      [...options].sort((a, b) => a.localeCompare(b, "fa")),
    );
    expect(options).not.toContain(null);
  });

  it("builds filter URLs and reset returns to the bare path", () => {
    const url = new URL(
      buildFilterUrl("/counselor", {
        ...EMPTY_FILTERS,
        q: "  سارا ",
        status: "S5",
        grade: "دهم",
      }),
      "http://localhost",
    );
    expect(url.pathname).toBe("/counselor");
    expect(url.searchParams.get("q")).toBe("سارا");
    expect(url.searchParams.get("status")).toBe("S5");
    expect(url.searchParams.get("grade")).toBe("دهم");
    expect(url.searchParams.has("page")).toBe(false);

    expect(buildFilterUrl("/counselor", EMPTY_FILTERS)).toBe("/counselor");
    expect(buildFilterUrl("/counselor", EMPTY_FILTERS, 1)).toBe("/counselor");
    expect(
      buildFilterUrl("/counselor", { ...EMPTY_FILTERS, status: "any" }, 2),
    ).toBe("/counselor?status=any&page=2");
    expect(buildFilterUrl("/counselor", EMPTY_FILTERS, 3)).toBe(
      "/counselor?page=3",
    );
    // Default sort (alerts/desc) is implicit; a deviation goes in the URL.
    expect(
      buildFilterUrl("/counselor", { ...EMPTY_FILTERS, sort: "name", order: "asc" }),
    ).toBe("/counselor?sort=name&order=asc");
    expect(
      buildFilterUrl("/counselor", { ...EMPTY_FILTERS, order: "asc" }),
    ).toBe("/counselor?order=asc");
    expect(
      buildFilterUrl("/counselor", { ...EMPTY_FILTERS, sort: "alerts", order: "desc" }),
    ).toBe("/counselor");
  });

  it("sorts by name, alert count and one signal in both directions", () => {
    const ids = (entries: readonly StudentAlertRow[]): string[] =>
      entries.map((entry) => entry.student.id);
    const rows = [NO_PLAN, BEHIND, HEALTHY];

    // Persian collation: رضا < سارا < نیلوفر.
    expect(ids(sortRows(rows, "name", "asc"))).toEqual(["2", "1", "3"]);
    expect(ids(sortRows(rows, "name", "desc"))).toEqual(["3", "1", "2"]);
    expect(ids(sortRows(rows, "alerts", "asc"))).toEqual(["3", "2", "1"]);
    expect(ids(sortRows(rows, "alerts", "desc"))).toEqual(["1", "2", "3"]);
    // S1: BEHIND has 2, the other two tie at 0 (name asc breaks the tie).
    expect(ids(sortRows(rows, "S1", "asc"))).toEqual(["2", "3", "1"]);
    expect(ids(sortRows(rows, "S1", "desc"))).toEqual(["1", "2", "3"]);
  });

  it("search, status and grade combine into one list and one URL", () => {
    const tenthAlert = row("11", "سارا دهمی", { S1: 1 }, false, "دهم");
    const tenthQuiet = row("12", "سارا آرام", {}, false, "دهم");
    const eleventhAlert = row("13", "سارا یازدهمی", { S1: 1 }, false, "یازدهم");
    const rows = [tenthAlert, tenthQuiet, eleventhAlert];
    const filters = {
      ...EMPTY_FILTERS,
      q: "  سارا ",
      status: "any" as const,
      grade: "دهم",
    };

    const visible = filterRows(applyFilters(rows, filters), filters.q);
    expect(visible.map((entry) => entry.student.id)).toEqual(["11"]);

    const url = new URL(buildFilterUrl("/counselor", filters), "http://localhost");
    expect([...url.searchParams.keys()].sort()).toEqual(["grade", "q", "status"]);
    expect(url.searchParams.get("q")).toBe("سارا");
    expect(url.searchParams.get("status")).toBe("any");
    expect(url.searchParams.get("grade")).toBe("دهم");
  });

  it("reset builds the bare path even with blank fields and page 1", () => {
    expect(
      buildFilterUrl("/counselor", { ...EMPTY_FILTERS, q: "  " }),
    ).toBe("/counselor");
    expect(buildFilterUrl("/counselor", EMPTY_FILTERS, 1)).toBe("/counselor");
  });

  it("cell state keeps known counts and marks an empty failed cell unknown", () => {
    const healthyCount = row("21", "سالم با هشدار", { S1: 2 });
    const healthyEmpty = row("22", "سالم خالی");
    const failedEmpty = row("23", "خراب خالی", {}, true);
    const failedCount = row("24", "خراب با هشدار", { S2: 1 }, true);

    expect(cellState(healthyCount, "S1")).toEqual({ count: 2, unknown: false });
    expect(cellState(healthyEmpty, "S1")).toEqual({ count: 0, unknown: false });
    expect(cellState(failedEmpty, "S1")).toEqual({ count: 0, unknown: true });
    // A failed row still shows the alerts a successful block produced.
    expect(cellState(failedCount, "S2")).toEqual({ count: 1, unknown: false });
  });
});
