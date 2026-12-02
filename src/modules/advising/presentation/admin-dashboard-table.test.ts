import { describe, expect, it } from "vitest";

import {
  buildSupervisionFilterUrl,
  readSupervisionFilters,
} from "./admin-dashboard-table";

describe("readSupervisionFilters", () => {
  it("trims the name and degrades unknown status/page values to the defaults", () => {
    expect(
      readSupervisionFilters({
        counselorQ: "  مریم ",
        counselorStatus: "bogus",
        counselorPage: "abc",
      }),
    ).toEqual({ name: "مریم", status: "all", page: 1 });

    expect(
      readSupervisionFilters({
        counselorStatus: "no-students",
        counselorPage: "2.9",
      }),
    ).toEqual({ name: "", status: "no-students", page: 2 });

    expect(readSupervisionFilters({ counselorPage: "-3" })).toEqual({
      name: "",
      status: "all",
      page: 1,
    });
  });
});

describe("buildSupervisionFilterUrl", () => {
  it("emits only non-default params and omits page 1", () => {
    expect(
      buildSupervisionFilterUrl({ name: "", status: "all", page: 1 }),
    ).toBe("/admin/dashboard");

    expect(
      buildSupervisionFilterUrl({ name: "مریم", status: "all", page: 1 }),
    ).toBe(`/admin/dashboard?counselorQ=${encodeURIComponent("مریم")}`);

    expect(
      buildSupervisionFilterUrl({ name: "", status: "planless", page: 1 }),
    ).toBe("/admin/dashboard?counselorStatus=planless");

    expect(
      buildSupervisionFilterUrl({ name: "", status: "overdue", page: 2 }, 2),
    ).toBe("/admin/dashboard?counselorStatus=overdue&counselorPage=2");
  });
});
