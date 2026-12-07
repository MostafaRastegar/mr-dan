import { describe, expect, it } from "vitest";

import {
  dashboardHrefForRole,
  postLoginHref,
} from "@/modules/advising/presentation/route-map";

describe("dashboardHrefForRole", () => {
  it("maps each role to a surface it can render", () => {
    expect(dashboardHrefForRole("student")).toBe("/dashboard");
    expect(dashboardHrefForRole("counselor")).toBe("/counselor");
    expect(dashboardHrefForRole("admin")).toBe("/admin/dashboard");
    expect(dashboardHrefForRole("operator")).toBe("/profile");
  });

  it("falls back to /profile for an unknown role", () => {
    expect(dashboardHrefForRole("intruder")).toBe("/profile");
  });
});

describe("postLoginHref", () => {
  it("pulls an un-onboarded student back to the wizard", () => {
    expect(postLoginHref({ role: "student", onboardedAt: null })).toBe(
      "/onboarding",
    );
  });

  it("lands an onboarded student on the dashboard", () => {
    expect(
      postLoginHref({ role: "student", onboardedAt: "2026-12-01T00:00:00.000Z" }),
    ).toBe("/dashboard");
  });

  it("ignores the flag for every non-student role", () => {
    expect(postLoginHref({ role: "counselor", onboardedAt: null })).toBe(
      "/counselor",
    );
    expect(postLoginHref({ role: "admin", onboardedAt: null })).toBe(
      "/admin/dashboard",
    );
    expect(postLoginHref({ role: "operator", onboardedAt: null })).toBe(
      "/profile",
    );
  });
});
