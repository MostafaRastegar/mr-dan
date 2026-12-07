import { execFileSync } from "node:child_process";

import { test, expect, type Page } from "@playwright/test";

import { TEST_IDS } from "@/constants/test-ids";

// E2E tests require a running dev server + Postgres.
// Skip unless explicitly enabled.
const e2eEnabled = process.env.E2E_ENABLED === "true";

/** Sets `onboardedAt` for a provisioned user so counselor surfaces include them. */
function markOnboarded(username: string): void {
  const code = `(async () => {
    const { prisma } = await import('./src/shared/prisma');
    await prisma.user.update({ where: { username: '${username}' }, data: { onboardedAt: new Date() } });
    await prisma.$disconnect();
  })();`;
  execFileSync("pnpm", ["exec", "tsx", "-e", code], {
    cwd: process.cwd(),
    encoding: "utf8",
  });
}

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
    // A fresh student lands on the wizard until onboarding is complete.
    await expect(page).toHaveURL(/\/onboarding$/);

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
    await expect(page).toHaveURL(/\/counselor$/);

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
    await expect(page).toHaveURL(/\/onboarding$/);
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

test.describe("admin dashboard", () => {
  test.skip(!e2eEnabled, "E2E tests disabled. Set E2E_ENABLED=true and start services.");

  async function provisionAndLogin(
    page: import("@playwright/test").Page,
    role: "counselor" | "admin" | "operator",
  ) {
    const username = `e2e_dash_${role}_${Date.now()}`;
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
    await expect(page).toHaveURL(
      role === "admin"
        ? /\/admin\/dashboard$/
        : role === "counselor"
          ? /\/counselor$/
          : /\/profile$/,
    );
  }

  async function registerStudent(page: import("@playwright/test").Page) {
    const username = `e2e_dash_stu_${Date.now()}`;
    const password = `e2e-pass-${Date.now()}`;
    await page.goto("/register");
    await page.getByTestId(TEST_IDS.FORM.INPUT("fullName")).fill("دانش‌آموز داشبورد");
    await page.getByTestId(TEST_IDS.FORM.INPUT("username")).fill(username);
    await page.getByTestId(TEST_IDS.FORM.INPUT("password")).fill(password);
    await page.getByTestId(TEST_IDS.FORM.SUBMIT("register")).click();
    await expect(page).toHaveURL(/\/onboarding$/);
  }

  test("admin sees the five dashboard sections from the admin nav", async ({ page }) => {
    await provisionAndLogin(page, "admin");
    await page.goto("/admin/dashboard");
    await expect(page.getByTestId(TEST_IDS.ADMIN.DASHBOARD)).toBeVisible();
    for (const id of [
      TEST_IDS.ADMIN.DASHBOARD_USERS,
      TEST_IDS.ADMIN.DASHBOARD_COVERAGE,
      TEST_IDS.ADMIN.DASHBOARD_INGESTION,
      TEST_IDS.ADMIN.DASHBOARD_RAG,
      TEST_IDS.ADMIN.DASHBOARD_SUPERVISION,
    ]) {
      await expect(page.getByTestId(id)).toBeVisible();
    }
    // The supervision filter is URL state and the server narrows the table.
    await page
      .getByTestId(TEST_IDS.ADMIN.DASHBOARD_SUPERVISION_FILTER_NAME)
      .fill("no-such-counselor-zzz");
    await expect(page).toHaveURL(/counselorQ=no-such-counselor-zzz/);
    await expect(
      page.getByText("مشاوری با این فیلتر پیدا نشد").first(),
    ).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.ADMIN.NAV_DASHBOARD).first()).toBeVisible();
  });

  test("student opening /admin/dashboard lands on /profile", async ({ page }) => {
    await registerStudent(page);
    await page.goto("/admin/dashboard");
    await expect(page).toHaveURL(/\/profile$/);
  });

  test("counselor opening /admin/dashboard lands on /profile", async ({ page }) => {
    await provisionAndLogin(page, "counselor");
    await page.goto("/admin/dashboard");
    await expect(page).toHaveURL(/\/profile$/);
  });

  test("operator can open the dashboard (user:read)", async ({ page }) => {
    await provisionAndLogin(page, "operator");
    await page.goto("/admin/dashboard");
    await expect(page.getByTestId(TEST_IDS.ADMIN.DASHBOARD)).toBeVisible();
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
    await expect(page).toHaveURL(
      role === "admin" ? /\/admin\/dashboard$/ : /\/counselor$/,
    );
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
    await expect(page).toHaveURL(/\/onboarding$/);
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
    markOnboarded(studentUsername);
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

test.describe("counselor student snapshot", () => {
  test.skip(!e2eEnabled, "E2E tests disabled. Set E2E_ENABLED=true and start services.");

  async function login(page: Page, username: string, password: string): Promise<void> {
    await page.context().clearCookies();
    await page.goto("/login");
    await page.getByTestId(TEST_IDS.FORM.INPUT("username")).fill(username);
    await page.getByTestId(TEST_IDS.FORM.INPUT("password")).fill(password);
    await page.getByTestId(TEST_IDS.FORM.SUBMIT("login")).click();
    await expect(page).not.toHaveURL(/\/login$/);
  }

  function provisionUser(role: "student" | "counselor" | "admin"): {    username: string;
    password: string;
  } {
    const username = `e2e_${role}_s${Date.now()}`;
    const stdout = execFileSync(
      "pnpm",
      ["exec", "tsx", "scripts/create-user.ts", username, "--role", role],
      { cwd: process.cwd(), encoding: "utf8" },
    );
    const password = stdout.trim().split("\n").pop() ?? "";
    expect(password.length).toBeGreaterThan(0);
    return { username, password };
  }

  /** Sets the goal, optionally links the student to a counselor, and records
   *  one karname on the newest seeded exam. Prints the student id. */
  function seedStudent(input: { student: string; counselor: string | null }): string {
    const counselorLookup = input.counselor
      ? `await prisma.user.findUnique({ where: { username: '${input.counselor}' }, select: { id: true } })`
      : "null";
    const code = `(async () => {
      const { prisma } = await import('./src/shared/prisma');
      const student = await prisma.user.findUnique({ where: { username: '${input.student}' }, select: { id: true } });
      const counselor = ${counselorLookup};
      await prisma.user.update({
        where: { id: student.id },
        data: { goalType: 'termim', counselorId: counselor ? counselor.id : null, onboardedAt: new Date() },
      });
      const exam = await prisma.exam.findFirst({
        where: { examDate: { not: null } },
        orderBy: { examDate: 'desc' },
        select: { id: true },
      });
      await prisma.studentExamResult.create({
        data: {
          studentId: student.id,
          examId: exam.id,
          taraz: 5000,
          subjectResults: {
            create: {
              subject: 'zist',
              volume: null,
              percent: 50,
              wrongCount: 5,
              totalCount: 20,
              blankCount: 0,
              timeStatus: 'ok',
              errorType: 'conceptual',
              weakChapterIds: [],
            },
          },
        },
      });
      console.log(student.id);
      await prisma.$disconnect();
    })();`;
    const stdout = execFileSync("pnpm", ["exec", "tsx", "-e", code], {
      cwd: process.cwd(),
      encoding: "utf8",
    });
    return stdout.trim().split("\n").pop() ?? "";
  }

  test("counselor of record sees the snapshot and the karname history", async ({ page }) => {
    test.setTimeout(150_000);
    const student = provisionUser("student");
    const counselor = provisionUser("counselor");
    const studentId = seedStudent({
      student: student.username,
      counselor: counselor.username,
    });
    expect(studentId.length).toBeGreaterThan(0);

    await login(page, counselor.username, counselor.password);
    await page.goto(`/counselor/students/${studentId}`);

    await expect(page.getByTestId(TEST_IDS.SNAPSHOT.GOAL)).toContainText("ترمیم");
    await expect(page.getByTestId(TEST_IDS.SNAPSHOT.EXAMS)).toBeVisible();
    await expect(page.getByText("تراز 5000")).toBeVisible();
    const exam = page.locator('[data-testid^="counselor-snapshot-exam-"]').first();
    await expect(exam).toBeVisible();
    await expect(exam).toContainText("درصد");
    await expect(page.getByTestId(TEST_IDS.SNAPSHOT.GRADES_EMPTY)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.SNAPSHOT.WEEKLY_EMPTY)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.SUPERVISION.HOMEWORK)).toContainText(
      "تکلیفی ثبت نشده است",
    );
    await expect(page.getByTestId(TEST_IDS.SUPERVISION.NUTRITION)).toContainText(
      "پروفایل بدنی دانش‌آموز کامل نیست",
    );
    await expect(page.getByTestId(TEST_IDS.SUPERVISION.BUDGET)).toContainText(
      "سقف ثبت‌شده",
    );
    await expect(page.getByTestId(TEST_IDS.COUNSELOR_PLAN.OPEN_HEADER_FORM)).toBeVisible();
  });

  test("another counselor gets no student data", async ({ page }) => {
    test.setTimeout(90_000);
    const student = provisionUser("student");
    const otherCounselor = provisionUser("counselor");
    const studentId = seedStudent({
      student: student.username,
      counselor: null,
    });

    await login(page, otherCounselor.username, otherCounselor.password);
    await page.goto(`/counselor/students/${studentId}`);
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByTestId(TEST_IDS.SNAPSHOT.EXAMS)).toHaveCount(0);
  });

  test("admin sees the snapshot read-only without write controls", async ({ page }) => {
    test.setTimeout(90_000);
    const student = provisionUser("student");
    const admin = provisionUser("admin");
    const studentId = seedStudent({
      student: student.username,
      counselor: null,
    });

    await login(page, admin.username, admin.password);
    await page.goto(`/counselor/students/${studentId}`);

    await expect(page.getByTestId(TEST_IDS.SUPERVISION.READONLY)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.SNAPSHOT.EXAMS)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.SNAPSHOT.GRADES_EMPTY)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.SNAPSHOT.WEEKLY_EMPTY)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.COUNSELOR_PLAN.HEADER_FORM)).toHaveCount(0);
    await expect(page.getByTestId(TEST_IDS.COUNSELOR_PLAN.OPEN_HEADER_FORM)).toHaveCount(0);
    await expect(page.getByTestId(TEST_IDS.COUNSELOR_PLAN.ENTRY_FORM)).toHaveCount(0);
    await expect(
      page.getByTestId(TEST_IDS.SCHEDULE_EDITOR.CREATE_DAY(0)),
    ).toHaveCount(0);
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
    await expect(page).toHaveURL(/\/onboarding$/);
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
    await expect(page).toHaveURL(
      role === "admin" ? /\/admin\/dashboard$/ : /\/counselor$/,
    );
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

test.describe("counselor dashboard", () => {
  test.skip(!e2eEnabled, "E2E tests disabled. Set E2E_ENABLED=true and start services.");

  async function login(page: Page, username: string, password: string): Promise<void> {
    await page.context().clearCookies();
    await page.goto("/login");
    await page.getByTestId(TEST_IDS.FORM.INPUT("username")).fill(username);
    await page.getByTestId(TEST_IDS.FORM.INPUT("password")).fill(password);
    await page.getByTestId(TEST_IDS.FORM.SUBMIT("login")).click();
    await expect(page).not.toHaveURL(/\/login$/);
  }

  function provisionUser(role: "student" | "counselor" | "admin"): {
    username: string;
    password: string;
  } {
    const username = `e2e_${role}_d${Date.now()}`;
    const stdout = execFileSync(
      "pnpm",
      ["exec", "tsx", "scripts/create-user.ts", username, "--role", role],
      { cwd: process.cwd(), encoding: "utf8" },
    );
    const password = stdout.trim().split("\n").pop() ?? "";
    expect(password.length).toBeGreaterThan(0);
    return { username, password };
  }

  /** Links a student to a counselor (or to nobody) and prints the student id. */
  function linkStudent(student: string, counselor: string | null): string {
    const counselorLookup = counselor
      ? `await prisma.user.findUnique({ where: { username: '${counselor}' }, select: { id: true } })`
      : "null";
    const code = `(async () => {
      const { prisma } = await import('./src/shared/prisma');
      const student = await prisma.user.findUnique({ where: { username: '${student}' }, select: { id: true } });
      const counselor = ${counselorLookup};
      await prisma.user.update({
        where: { id: student.id },
        data: { counselorId: counselor ? counselor.id : null, onboardedAt: new Date() },
      });
      console.log(student.id);
      await prisma.$disconnect();
    })();`;
    const stdout = execFileSync("pnpm", ["exec", "tsx", "-e", code], {
      cwd: process.cwd(),
      encoding: "utf8",
    });
    return stdout.trim().split("\n").pop() ?? "";
  }

  /** Gives the student a study plan so S5 (no plan) no longer matches. */
  function addPlan(student: string, counselor: string): void {
    const code = `(async () => {
      const { prisma } = await import('./src/shared/prisma');
      const student = await prisma.user.findUnique({ where: { username: '${student}' }, select: { id: true } });
      const counselor = await prisma.user.findUnique({ where: { username: '${counselor}' }, select: { id: true } });
      await prisma.studyPlan.upsert({
        where: { studentId: student.id },
        create: { studentId: student.id, counselorId: counselor.id },
        update: { counselorId: counselor.id },
      });
      await prisma.$disconnect();
    })();`;
    execFileSync("pnpm", ["exec", "tsx", "-e", code], {
      cwd: process.cwd(),
      encoding: "utf8",
    });
  }

  test("counselor of record sees only own students", async ({ page }) => {
    test.setTimeout(150_000);
    const mineA = provisionUser("student");
    const mineB = provisionUser("student");
    const foreign = provisionUser("student");
    const counselor = provisionUser("counselor");
    const other = provisionUser("counselor");
    const idA = linkStudent(mineA.username, counselor.username);
    const idB = linkStudent(mineB.username, counselor.username);
    const idForeign = linkStudent(foreign.username, other.username);
    expect([idA, idB, idForeign].every((id) => id.length > 0)).toBe(true);

    await login(page, counselor.username, counselor.password);
    await page.goto("/counselor");

    // The card test id renders twice: desktop table + mobile card list.
    const table = page.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.TABLE);
    await expect(page.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.PAGE)).toBeVisible();
    await expect(table.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.CARD(idA))).toBeVisible();
    await expect(table.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.CARD(idB))).toBeVisible();
    await expect(table.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.CARD(idForeign))).toHaveCount(0);
    await expect(page.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.OVERVIEW("students"))).toContainText("۲");

    // Sorting is URL state, not antd-local: both students tie on alerts, so the
    // default order is name-asc and the second click (name desc) flips the rows.
    const firstRow = table.locator("tbody tr.ant-table-row").first();
    const nameSorter = table.locator("thead th", { hasText: "دانش‌آموز" });
    await expect(firstRow).toContainText(mineA.username);
    await nameSorter.click();
    await expect(page).toHaveURL(/sort=name&order=asc/);
    await nameSorter.click();
    await expect(page).toHaveURL(/sort=name&order=desc/);
    await expect(firstRow).toContainText(mineB.username);
  });

  test("a foreign counselor gets the honest empty state", async ({ page }) => {
    test.setTimeout(90_000);
    const student = provisionUser("student");
    const owner = provisionUser("counselor");
    const other = provisionUser("counselor");
    const studentId = linkStudent(student.username, owner.username);
    expect(studentId.length).toBeGreaterThan(0);

    await login(page, other.username, other.password);
    await page.goto("/counselor");

    await expect(page.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.EMPTY)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.CARD(studentId))).toHaveCount(0);
  });

  test("admin gets the read-only honest state", async ({ page }) => {
    test.setTimeout(90_000);
    const student = provisionUser("student");
    const counselor = provisionUser("counselor");
    const admin = provisionUser("admin");
    const studentId = linkStudent(student.username, counselor.username);
    expect(studentId.length).toBeGreaterThan(0);

    await login(page, admin.username, admin.password);
    await page.goto("/counselor");

    await expect(page.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.EMPTY)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.CARD(studentId))).toHaveCount(0);
    await expect(page.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.FILTER_APPLY)).toHaveCount(0);
    await expect(page.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.ACTION(studentId))).toHaveCount(0);
  });

  test("?status=S5 narrows the table to students without a plan", async ({ page }) => {
    test.setTimeout(120_000);
    const noPlan = provisionUser("student");
    const withPlan = provisionUser("student");
    const counselor = provisionUser("counselor");
    const noPlanId = linkStudent(noPlan.username, counselor.username);
    const withPlanId = linkStudent(withPlan.username, counselor.username);
    expect([noPlanId, withPlanId].every((id) => id.length > 0)).toBe(true);
    addPlan(withPlan.username, counselor.username);

    await login(page, counselor.username, counselor.password);
    await page.goto("/counselor");
    // The card test id renders twice: desktop table + mobile card list.
    const table = page.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.TABLE);
    await expect(table.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.CARD(noPlanId))).toBeVisible();
    await expect(table.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.CARD(withPlanId))).toBeVisible();

    await page.goto("/counselor?status=S5");
    await expect(table.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.CARD(noPlanId))).toBeVisible();
    await expect(table.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.CARD(withPlanId))).toHaveCount(0);
    await expect(
      table.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.ALERT("S5", noPlanId)),
    ).toBeVisible();
    await expect(
      table.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.ALERT("S5", withPlanId)),
    ).toHaveCount(0);

    // A column-funnel change must drop a stale ?page= and land on page 1.
    await page.goto("/counselor?page=2");
    await expect(table.getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.CARD(noPlanId))).toBeVisible();
    await page
      .getByTestId(TEST_IDS.COUNSELOR_DASHBOARD.TABLE)
      .locator('thead button[aria-label="فیلتر تکلیف سررسیدشده"]')
      .click();
    await page
      .locator(".ant-dropdown:visible")
      .getByText("هشدار ندارد", { exact: true })
      .click();
    await page
      .locator(".ant-dropdown:visible button", { hasText: "تایید" })
      .click();
    await expect(page).not.toHaveURL(/[?&]page=/, { timeout: 15_000 });
  });
});
