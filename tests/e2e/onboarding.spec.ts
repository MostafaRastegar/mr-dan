import { execFileSync } from "node:child_process";

import { test, expect, type Page } from "@playwright/test";

import { TEST_IDS } from "@/constants/test-ids";

// E2E tests require a running dev server + Postgres (and seeded catalogs).
// Skip unless explicitly enabled.
const e2eEnabled = process.env.E2E_ENABLED === "true";

async function registerStudent(page: Page): Promise<{ username: string; password: string }> {
  const username = `e2e_onb_${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
  const password = `e2e-pass-${Date.now()}`;
  await page.goto("/register");
  await page.getByTestId(TEST_IDS.FORM.INPUT("fullName")).fill("دانش‌آموز آنبوردینگ");
  await page.getByTestId(TEST_IDS.FORM.INPUT("username")).fill(username);
  await page.getByTestId(TEST_IDS.FORM.INPUT("password")).fill(password);
  await page.getByTestId(TEST_IDS.FORM.SUBMIT("register")).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  return { username, password };
}

function userIdOf(username: string): string {
  const code = `(async () => {
    const { prisma } = await import('./src/shared/prisma');
    const user = await prisma.user.findUnique({ where: { username: '${username}' }, select: { id: true } });
    console.log(user.id);
    await prisma.$disconnect();
  })();`;
  const stdout = execFileSync("pnpm", ["exec", "tsx", "-e", code], {
    cwd: process.cwd(),
    encoding: "utf8",
  });
  return stdout.trim().split("\n").pop() ?? "";
}

async function login(page: Page, username: string, password: string): Promise<void> {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByTestId(TEST_IDS.FORM.INPUT("username")).fill(username);
  await page.getByTestId(TEST_IDS.FORM.INPUT("password")).fill(password);
  await page.getByTestId(TEST_IDS.FORM.SUBMIT("login")).click();
}

async function logout(page: Page): Promise<void> {
  await page.getByTestId(TEST_IDS.NAV.LOGOUT_DESKTOP).click();
  await expect(page).toHaveURL(/\/login$/);
}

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

async function provisionAndLogin(
  page: Page,
  role: "counselor" | "admin" | "operator",
): Promise<void> {
  const username = `e2e_onb_${role}_${Date.now()}`;
  const stdout = execFileSync(
    "pnpm",
    ["exec", "tsx", "scripts/create-user.ts", username, "--role", role],
    { cwd: process.cwd(), encoding: "utf8" },
  );
  const password = stdout.trim().split("\n").pop() ?? "";
  expect(password.length).toBeGreaterThan(0);
  await login(page, username, password);
}

async function pickFirstOption(page: Page, testId: string): Promise<void> {
  await page.getByTestId(testId).click();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator(".ant-select-dropdown:visible")).toHaveCount(0);
}

test.describe("post-login onboarding", () => {
  test.skip(!e2eEnabled, "E2E tests disabled. Set E2E_ENABLED=true and start services.");

  test("role lands: counselor → /counselor, admin → /admin/dashboard, operator → /profile", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await provisionAndLogin(page, "counselor");
    await expect(page).toHaveURL(/\/counselor$/, { timeout: 30_000 });

    await provisionAndLogin(page, "admin");
    await expect(page).toHaveURL(/\/admin\/dashboard$/, { timeout: 30_000 });

    await provisionAndLogin(page, "operator");
    await expect(page).toHaveURL(/\/profile$/, { timeout: 30_000 });
  });

  test("register: a new student lands on /onboarding at 0/4", async ({ page }) => {
    await registerStudent(page);
    await expect(page.getByTestId(TEST_IDS.ONBOARDING.PAGE)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.ONBOARDING.STEP("school"))).toBeVisible();
    await expect(page.getByText(/از ۴ گام/)).toBeVisible();
  });

  test("pull-back: skip keeps the flag null and the next login returns to /onboarding", async ({
    page,
  }) => {
    const { username, password } = await registerStudent(page);

    await pickOption(page, TEST_IDS.FORM.SELECT("grade"), "دوازدهم");
    await pickOption(page, TEST_IDS.FORM.SELECT("fieldOfStudy"), "ریاضی فیزیک");
    await page.getByTestId(TEST_IDS.ONBOARDING.SUBMIT("school")).click();
    await expect(page.getByTestId(TEST_IDS.ONBOARDING.STEP("study"))).toBeVisible();

    await page.getByTestId(TEST_IDS.ONBOARDING.SKIP).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await logout(page);
    await login(page, username, password);
    await expect(page).toHaveURL(/\/onboarding$/);
    // The school step is counted done, so the wizard reopens on the study step.
    await expect(page.getByTestId(TEST_IDS.ONBOARDING.STEP("study"))).toBeVisible();
  });

  test("nag: the completion nag renders on at least two surfaces while the flag is null", async ({
    page,
  }) => {
    await registerStudent(page);
    await page.getByTestId(TEST_IDS.ONBOARDING.SKIP).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByTestId(TEST_IDS.ONBOARDING.BANNER).first()).toBeVisible();

    await page.goto("/profile");
    await expect(page.getByTestId(TEST_IDS.ONBOARDING.BANNER).first()).toBeVisible();
  });

  test("onboarded redirects: after the fourth step the flag is set and /onboarding redirects", async ({
    page,
  }) => {
    await registerStudent(page);

    // 1 — school
    await pickOption(page, TEST_IDS.FORM.SELECT("grade"), "دوازدهم");
    await pickOption(page, TEST_IDS.FORM.SELECT("fieldOfStudy"), "ریاضی فیزیک");
    await page.getByTestId(TEST_IDS.ONBOARDING.SUBMIT("school")).click();

    // 2 — study
    await pickOption(page, TEST_IDS.PROFILE.SCHOOL_MODE, "حضوری");
    await pickFirstOption(page, TEST_IDS.PROFILE.NEED);
    await page.getByTestId(TEST_IDS.PROFILE.MOCK_EXAMS).click();
    await page.getByTestId(TEST_IDS.ONBOARDING.SUBMIT("study")).click();

    // 3 — program: add one row (wait for it to persist), then continue
    await pickFirstOption(page, TEST_IDS.SCHOOL_PROGRAM.SUBJECT_SELECT);
    await page.getByTestId(TEST_IDS.SCHOOL_PROGRAM.ADD_ROW).click();
    await expect(
      page.locator('[data-testid^="onboarding-program-delete-"]'),
    ).toHaveCount(1);
    await page.getByTestId(TEST_IDS.ONBOARDING.SUBMIT("program")).click();

    // 4 — sleep
    await page.getByTestId(TEST_IDS.FORM.INPUT("sleepTime")).fill("23:00");
    await page.getByTestId(TEST_IDS.FORM.INPUT("wakeTime")).fill("07:00");
    await page.getByTestId(TEST_IDS.ONBOARDING.SUBMIT("sleep")).click();
    // Final success re-renders the layout (router.refresh): the wizard redirects
    // away and the exams nudge replaces the onboarding nag without a manual reload.
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByTestId(TEST_IDS.EXAMS_NUDGE.BANNER)).toBeVisible();
    await expect(page.getByTestId(TEST_IDS.ONBOARDING.BANNER)).toHaveCount(0);

    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByTestId(TEST_IDS.ONBOARDING.PAGE)).toHaveCount(0);
    await expect(page.getByTestId(TEST_IDS.ONBOARDING.BANNER)).toHaveCount(0);
  });
});

test.describe("counselor onboarding scope", () => {
  test.skip(!e2eEnabled, "E2E tests disabled. Set E2E_ENABLED=true and start services.");

  test("counselor scope: an un-onboarded student is never listed and detail redirects", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    // Register a flag-null student, then try to reach their detail as counselor.
    const { username: studentUsername } = await registerStudent(page);
    const studentId = userIdOf(studentUsername);
    expect(studentId.length).toBeGreaterThan(0);
    await page.getByTestId(TEST_IDS.ONBOARDING.SKIP).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await logout(page);

    await provisionAndLogin(page, "counselor");
    await expect(page).toHaveURL(/\/counselor$/, { timeout: 30_000 });

    await page.goto("/counselor/students");
    await expect(page.getByText(studentUsername)).toHaveCount(0);

    // Direct detail access for a flag-null student must provoke the redirect.
    await page.goto(`/counselor/students/${studentId}`);
    await expect(page).toHaveURL(/\/counselor\/students\?notice=not-onboarded$/, {
      timeout: 30_000,
    });
    await expect(
      page.getByText("این دانش‌آموز پروفایل خود را کامل نکرده است و قابل مشاوره نیست"),
    ).toBeVisible();
  });
});
