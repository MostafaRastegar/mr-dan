import { execFileSync } from "node:child_process";

import { test, expect, type Page } from "@playwright/test";

import { TEST_IDS } from "@/constants/test-ids";

// E2E tests require a running dev server + Postgres.
// Skip unless explicitly enabled.
const e2eEnabled = process.env.E2E_ENABLED === "true";

test.describe("access control baseline", () => {
  test.skip(!e2eEnabled, "E2E tests disabled. Set E2E_ENABLED=true and start services.");

  test("anonymous GET /api/documents returns 401", async ({ request }) => {
    const res = await request.get("/api/documents");
    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("unauthorized");
  });

  test("anonymous GET /api/admin/stats returns 401", async ({ request }) => {
    const res = await request.get("/api/admin/stats");
    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("unauthorized");
  });

  test("anonymous /chat is redirected to /login", async ({ page }) => {
    await page.goto("/chat");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("counselor calling /api/admin/stats returns 403", async ({ request }) => {
    test.fixme(true, "no dev-seeded counselor session available; register/login then promote via scripts/create-user.ts first");
  });

  test("admin calling /api/admin/stats returns 200", async ({ request }) => {
    test.fixme(true, "no dev-seeded admin user; create one via scripts/create-user.ts then log in");
  });

  test("student opening /api-docs lands on /profile", async ({ page }) => {
    test.fixme(true, "no dev-seeded student session available; register first");
  });

  test("student counselor pages redirect to /profile", async ({ page }) => {
    const username = `e2e_student_${Date.now()}`;
    const password = `e2e-pass-${Date.now()}`;

    await page.goto("/register");
    await page.getByTestId(TEST_IDS.FORM.INPUT("fullName")).fill("دانش‌آموز مرزی");
    await page.getByTestId(TEST_IDS.FORM.INPUT("username")).fill(username);
    await page.getByTestId(TEST_IDS.FORM.INPUT("password")).fill(password);
    await page.getByTestId(TEST_IDS.FORM.SUBMIT("register")).click();
    await expect(page).toHaveURL(/\/profile/);

    await page.goto("/counselor/students");
    await expect(page).toHaveURL(/\/profile$/);

    await page.goto(
      "/counselor/students/00000000-0000-0000-0000-000000000000",
    );
    await expect(page).toHaveURL(/\/profile$/);
  });
});

test.describe("counselor roster separation", () => {
  test.skip(!e2eEnabled, "E2E tests disabled. Set E2E_ENABLED=true and start services.");

  test("roster sections render separately for a counselor", async ({ page }) => {
    const username = `e2e_counselor_${Date.now()}`;
    const stdout = execFileSync(
      "pnpm",
      ["exec", "tsx", "scripts/create-user.ts", username, "--role", "counselor"],
      { cwd: process.cwd(), encoding: "utf8" },
    );
    const password = stdout.trim().split("\n").pop() ?? "";
    expect(password.length).toBeGreaterThan(0);

    await page.context().clearCookies();
    await page.goto("/login");
    await page.getByTestId(TEST_IDS.FORM.INPUT("username")).fill(username);
    await page.getByTestId(TEST_IDS.FORM.INPUT("password")).fill(password);
    await page.getByTestId(TEST_IDS.FORM.SUBMIT("login")).click();
    await expect(page).toHaveURL(/\/profile$/);

    await page.goto("/counselor/students");
    await expect(page.getByTestId(TEST_IDS.ROSTER.UNASSIGNED_SECTION)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.ROSTER.TABLE)).toBeVisible();
    await expect(page.getByRole("heading", { name: "بدون گروه" })).toBeVisible();
  });
});

test.describe("admin panel access control", () => {
  test.skip(!e2eEnabled, "E2E tests disabled. Set E2E_ENABLED=true and start services.");

  async function registerStudent(page: import("@playwright/test").Page) {
    const username = `e2e_admin_${Date.now()}`;
    const password = `e2e-pass-${Date.now()}`;
    await page.goto("/register");
    await page.getByTestId(TEST_IDS.FORM.INPUT("fullName")).fill("دانش‌آموز پنل");
    await page.getByTestId(TEST_IDS.FORM.INPUT("username")).fill(username);
    await page.getByTestId(TEST_IDS.FORM.INPUT("password")).fill(password);
    await page.getByTestId(TEST_IDS.FORM.SUBMIT("register")).click();
    await expect(page).toHaveURL(/\/profile/);
  }

  test("anonymous GET /admin/users redirects to /login", async ({ page }) => {
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("student opening /admin/users lands on /profile", async ({ page }) => {
    await registerStudent(page);
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/\/profile$/);
  });

  test("operator sees the users table without the role control", async ({ page }) => {
    // Provision a fresh operator with a known password, then log in through the UI.
    const username = `e2e_operator_${Date.now()}`;
    const stdout = execFileSync(
      "pnpm",
      ["exec", "tsx", "scripts/create-user.ts", username, "--role", "operator"],
      { cwd: process.cwd(), encoding: "utf8" },
    );
    const password = stdout.trim().split("\n").pop() ?? "";
    expect(password.length).toBeGreaterThan(0);

    await page.context().clearCookies();
    await page.goto("/login");
    await page.getByTestId(TEST_IDS.FORM.INPUT("username")).fill(username);
    await page.getByTestId(TEST_IDS.FORM.INPUT("password")).fill(password);
    await page.getByTestId(TEST_IDS.FORM.SUBMIT("login")).click();
    await expect(page).toHaveURL(/\/profile$/);

    await page.goto("/admin/users");
    await expect(page.getByTestId(TEST_IDS.ADMIN.USERS_TABLE)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.ADMIN.ROLE_SELECT)).toHaveCount(0);
  });
});

test.describe("role×feature gating", () => {
  test.skip(!e2eEnabled, "E2E tests disabled. Set E2E_ENABLED=true and start services.");

  const STUDENT_PAGES = ["/homework", "/schedule", "/nutrition", "/budget", "/leisure"];

  async function provisionAndLogin(
    page: import("@playwright/test").Page,
    role: "counselor" | "admin" | "operator",
  ) {
    const username = `e2e_${role}_${Date.now()}`;
    const stdout = execFileSync(
      "pnpm",
      ["exec", "tsx", "scripts/create-user.ts", username, "--role", role],
      { cwd: process.cwd(), encoding: "utf8" },
    );
    const password = stdout.trim().split("\n").pop() ?? "";
    expect(password.length).toBeGreaterThan(0);

    await page.context().clearCookies();
    await page.goto("/login");
    await page.getByTestId(TEST_IDS.FORM.INPUT("username")).fill(username);
    await page.getByTestId(TEST_IDS.FORM.INPUT("password")).fill(password);
    await page.getByTestId(TEST_IDS.FORM.SUBMIT("login")).click();
    await expect(page).toHaveURL(/\/profile$/);
    return username;
  }

  async function registerStudent(page: import("@playwright/test").Page) {
    const username = `e2e_student_${Date.now()}`;
    const password = `e2e-pass-${Date.now()}`;
    await page.goto("/register");
    await page.getByTestId(TEST_IDS.FORM.INPUT("fullName")).fill("دانش‌آموز گیت");
    await page.getByTestId(TEST_IDS.FORM.INPUT("username")).fill(username);
    await page.getByTestId(TEST_IDS.FORM.INPUT("password")).fill(password);
    await page.getByTestId(TEST_IDS.FORM.SUBMIT("register")).click();
    await expect(page).toHaveURL(/\/profile/);
    return username;
  }

  for (const role of ["counselor", "admin"] as const) {
    test(`student pages denied — ${role} direct nav lands on /profile`, async ({ page }) => {
      await provisionAndLogin(page, role);
      for (const path of STUDENT_PAGES) {
        await page.goto(path);
        await expect(page).toHaveURL(/\/profile$/);
      }
    });
  }

  test("student schedule readonly", async ({ page }) => {
    await registerStudent(page);
    await page.goto("/schedule");
    await expect(page.getByTestId(TEST_IDS.SCHEDULE.CREATE_FORM)).toHaveCount(0);
    await expect(
      page.getByTestId(TEST_IDS.SCHOOL_PROGRAM.OPEN_FORM),
    ).toBeVisible();
  });

  test("admin supervision of a student is read-only", async ({ page }) => {
    const studentUsername = await registerStudent(page);
    await provisionAndLogin(page, "admin");

    await page.goto(`/admin/users?q=${studentUsername}`);
    const link = page.locator('a[data-testid^="admin-users-supervise-"]').first();
    await expect(link).toBeVisible();
    await link.click();

    await expect(page).toHaveURL(/\/counselor\/students\//);
    await expect(page.getByTestId(TEST_IDS.SUPERVISION.READONLY)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.SUPERVISION.HOMEWORK)).toBeVisible();
    await expect(
      page.getByTestId(TEST_IDS.SCHEDULE_EDITOR.CREATE_DAY(0)),
    ).toHaveCount(0);
    await expect(page.getByTestId(TEST_IDS.SUPERVISION.NUTRITION)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.SUPERVISION.BUDGET)).toBeVisible();
  });
});

test.describe("exam surfaces", () => {
  test.skip(!e2eEnabled, "E2E tests disabled. Set E2E_ENABLED=true and start services.");

  // antd 6 dropped `role="option"`; drive the dropdown by keyboard until the
  // active option title matches, then commit with Enter.
  async function pickOption(page: Page, testId: string, label: string): Promise<void> {
    await page.getByTestId(testId).click();
    const active = page.locator(
      ".ant-select-dropdown:visible .ant-select-item-option-active",
    );
    for (let i = 0; i < 12; i += 1) {
      if ((await active.getAttribute("title")) === label) break;
      await page.keyboard.press("ArrowDown");
    }
    await expect(active).toHaveAttribute("title", label);
    await page.keyboard.press("Enter");
    await expect(page.locator(".ant-select-dropdown:visible")).toHaveCount(0);
  }

  async function registerStudent(page: Page): Promise<void> {
    const username = `e2e_exam_${Date.now()}`;
    const password = `e2e-pass-${Date.now()}`;
    await page.goto("/register");
    await page.getByTestId(TEST_IDS.FORM.INPUT("fullName")).fill("دانش‌آموز آزمون");
    await page.getByTestId(TEST_IDS.FORM.INPUT("username")).fill(username);
    await page.getByTestId(TEST_IDS.FORM.INPUT("password")).fill(password);
    await page.getByTestId(TEST_IDS.FORM.SUBMIT("register")).click();
    await expect(page).toHaveURL(/\/profile/);
  }

  async function saveProfileChoice(
    page: Page,
    field: "grade" | "fieldOfStudy" | "goalType",
    label: string,
  ): Promise<void> {
    await page.goto("/profile");
    await pickOption(page, TEST_IDS.FORM.SELECT(field), label);
    await page.getByTestId(TEST_IDS.FORM.SUBMIT("profile")).click();
    await expect(page.getByTestId(TEST_IDS.PROFILE.SAVED)).toBeVisible();
  }

  async function provisionAndLogin(
    page: Page,
    role: "counselor" | "admin",
  ): Promise<void> {
    const username = `e2e_exam_${role}_${Date.now()}`;
    const stdout = execFileSync(
      "pnpm",
      ["exec", "tsx", "scripts/create-user.ts", username, "--role", role],
      { cwd: process.cwd(), encoding: "utf8" },
    );
    const password = stdout.trim().split("\n").pop() ?? "";
    expect(password.length).toBeGreaterThan(0);

    await page.context().clearCookies();
    await page.goto("/login");
    await page.getByTestId(TEST_IDS.FORM.INPUT("username")).fill(username);
    await page.getByTestId(TEST_IDS.FORM.INPUT("password")).fill(password);
    await page.getByTestId(TEST_IDS.FORM.SUBMIT("login")).click();
    await expect(page).toHaveURL(/\/profile$/);
  }

  test("student with grade and field reaches /exams and /grades", async ({ page }) => {
    // Profile saves, two karname saves and page loads on a cold dev server.
    test.setTimeout(90_000);
    await registerStudent(page);
    await saveProfileChoice(page, "grade", "دوازدهم");
    await saveProfileChoice(page, "fieldOfStudy", "علوم تجربی");
    await saveProfileChoice(page, "goalType", "ترمیم");

    await page.goto("/exams");
    await expect(page).not.toHaveURL(/\/login$/);
    await expect(page.getByTestId(TEST_IDS.EXAMS.ADD)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.EXAMS.FORM)).toHaveCount(0);
    await expect(page.getByTestId(TEST_IDS.EXAMS.PROFILE_INCOMPLETE)).toHaveCount(0);
    await expect(page.getByTestId(TEST_IDS.EXAMS.RESULTS)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.EXAMS.RESULTS_EMPTY)).toBeVisible();

    // «افزودن کارنامه» opens create mode with an empty exam select.
    await page.getByTestId(TEST_IDS.EXAMS.ADD).click();
    await expect(page.getByTestId(TEST_IDS.EXAMS.SELECT)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.EXAMS.FORM)).toHaveCount(0);

    await page.getByTestId(TEST_IDS.EXAMS.SELECT).click();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId(TEST_IDS.EXAMS.FORM)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.EXAMS.TARAZ)).toHaveValue("");
    await page.getByTestId(TEST_IDS.EXAMS.TARAZ).fill("5000");
    await page.getByTestId(TEST_IDS.EXAMS.SAVE).click();
    await expect(page.getByTestId(TEST_IDS.EXAMS.SAVED)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.EXAMS.FORM)).toHaveCount(0);
    await expect(page.getByTestId(TEST_IDS.EXAMS.RESULTS_EMPTY)).toHaveCount(0);

    // Edit prefills; «لغو ویرایش» clears the prefill and closes the form.
    await page.getByRole("link", { name: "ویرایش" }).first().click();
    await expect(page.getByTestId(TEST_IDS.EXAMS.FORM)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.EXAMS.TARAZ)).toHaveValue("5000");
    await page.getByTestId(TEST_IDS.EXAMS.CANCEL_EDIT).click();
    await expect(page.getByTestId(TEST_IDS.EXAMS.FORM)).toHaveCount(0);
    await expect(page.getByTestId(TEST_IDS.EXAMS.ADD)).toBeVisible();

    await page.goto("/grades");
    await expect(page.getByTestId(TEST_IDS.GRADES.ADD)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.GRADES.FORM)).toHaveCount(0);
    await expect(page.getByTestId(TEST_IDS.GRADES.NOT_ENABLED)).toHaveCount(0);
    await expect(page.getByTestId(TEST_IDS.GRADES.EMPTY)).toBeVisible();

    await page.getByTestId(TEST_IDS.GRADES.ADD).click();
    await expect(page.getByTestId(TEST_IDS.GRADES.FORM)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.GRADES.SCORE)).toHaveValue("");
    await pickOption(page, TEST_IDS.GRADES.TERM, "نوبت اول ۱۴۰۵–۱۴۰۶");
    // The subject list is long and virtualized; the first option is enough here.
    await page.getByTestId(TEST_IDS.GRADES.SUBJECT).click();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.locator(".ant-select-dropdown:visible")).toHaveCount(0);
    await page.getByTestId(TEST_IDS.GRADES.SCORE).fill("18");
    await page.getByTestId(TEST_IDS.GRADES.SAVE).click();
    await expect(page.getByTestId(TEST_IDS.GRADES.SAVED)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.GRADES.FORM)).toHaveCount(0);
    await expect(page.getByTestId(TEST_IDS.GRADES.LIST)).toBeVisible();

    await page.getByRole("button", { name: "ویرایش" }).first().click();
    await expect(page.getByTestId(TEST_IDS.GRADES.FORM)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.GRADES.SCORE)).toHaveValue(/^18(\.0+)?$/);
    await page.getByTestId(TEST_IDS.GRADES.CANCEL_EDIT).click();
    await expect(page.getByTestId(TEST_IDS.GRADES.SCORE)).toHaveValue("");
    await page.getByTestId(TEST_IDS.GRADES.CLOSE).click();
    await expect(page.getByTestId(TEST_IDS.GRADES.FORM)).toHaveCount(0);

    // Mobile: forms are bottom sheets, tables render as card lists.
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/exams");
    await expect(page.getByTestId(`${TEST_IDS.EXAMS.RESULTS_TABLE}-card`)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.EXAMS.RESULTS_TABLE)).toBeHidden();
    await page.getByTestId(TEST_IDS.EXAMS.ADD).click();
    await expect(page.getByTestId(TEST_IDS.EXAMS.SHEET)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.EXAMS.FORM)).toHaveCount(0);
    await page.getByTestId(TEST_IDS.EXAMS.CLOSE).click();
    await expect(page.getByTestId(TEST_IDS.EXAMS.SHEET)).toBeHidden();

    // The long karname edit form scrolls inside the sheet; the submit button
    // must be reachable without the body being clipped.
    await page.getByRole("link", { name: "ویرایش" }).first().click();
    const sheetBody = page
      .getByTestId(TEST_IDS.EXAMS.SHEET)
      .locator(".ant-drawer-body");
    await expect(sheetBody).toBeVisible();
    const metrics = await sheetBody.evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      overflowY: getComputedStyle(el).overflowY,
    }));
    expect(metrics.overflowY).toBe("auto");
    expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);
    await page.getByTestId(TEST_IDS.EXAMS.SAVE).scrollIntoViewIfNeeded();
    await expect(page.getByTestId(TEST_IDS.EXAMS.SAVE)).toBeInViewport();
    await page.getByTestId(TEST_IDS.EXAMS.CANCEL_EDIT).click();
    await expect(page.getByTestId(TEST_IDS.EXAMS.SHEET)).toBeHidden();

    await page.goto("/grades");
    await expect(page.getByTestId(`${TEST_IDS.GRADES.LIST}-card`)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.GRADES.LIST)).toBeHidden();
    await page.getByTestId(TEST_IDS.GRADES.ADD).click();
    await expect(page.getByTestId(TEST_IDS.GRADES.SHEET)).toBeVisible();
    await page.getByTestId(TEST_IDS.GRADES.CLOSE).click();
    await expect(page.getByTestId(TEST_IDS.GRADES.SHEET)).toBeHidden();
    await page.setViewportSize({ width: 1280, height: 720 });

    await saveProfileChoice(page, "goalType", "کنکور و ترمیم");
    await page.goto("/grades");
    await expect(page.getByTestId(TEST_IDS.GRADES.ADD)).toBeVisible();

    await saveProfileChoice(page, "goalType", "کنکور");
    await page.goto("/grades");
    await expect(page.getByTestId(TEST_IDS.GRADES.NOT_ENABLED)).toBeVisible();
  });

  test("profile-incomplete student sees the honest empty state", async ({ page }) => {
    await registerStudent(page);

    await page.goto("/exams");
    await expect(page.getByTestId(TEST_IDS.EXAMS.PROFILE_INCOMPLETE)).toBeVisible();

    await page.goto("/grades");
    await expect(page.getByTestId(TEST_IDS.GRADES.NOT_ENABLED)).toBeVisible();
    await expect(
      page.getByRole("link", { name: "تغییر هدف در پروفایل" }),
    ).toBeVisible();
  });

  for (const role of ["counselor", "admin"] as const) {
    test(`${role} is redirected away from /exams and /grades`, async ({ page }) => {
      await provisionAndLogin(page, role);
      for (const path of ["/exams", "/grades"]) {
        await page.goto(path);
        await expect(page).toHaveURL(/\/profile$/);
      }
    });
  }
});
