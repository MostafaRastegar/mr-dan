import { execFileSync } from "node:child_process";

import { test, expect, type Page } from "@playwright/test";

import { TEST_IDS } from "@/constants/test-ids";

// E2E tests require a running dev server + Postgres.
// Skip unless explicitly enabled.
const e2eEnabled = process.env.E2E_ENABLED === "true";

/** antd 6 hides option roles and virtualizes the list; drive it with keys. */
async function pickOption(page: Page, testId: string, label: string): Promise<void> {
  await page.getByTestId(testId).click();
  const active = page.locator(".ant-select-dropdown:visible .ant-select-item-option-active");
  for (let i = 0; i < 12; i += 1) {
    if ((await active.getAttribute("title")) === label) break;
    await page.keyboard.press("ArrowDown");
  }
  await expect(active).toHaveAttribute("title", label);
  await page.keyboard.press("Enter");
  await expect(page.locator(".ant-select-dropdown:visible")).toHaveCount(0);
}

/** Select the first real option, whatever the seeded catalog offers. */
async function pickFirstOption(page: Page, testId: string): Promise<string> {
  await page.getByTestId(testId).click();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator(".ant-select-dropdown:visible")).toHaveCount(0);
  const text = (await page.getByTestId(testId).innerText()).trim();
  expect(text.length).toBeGreaterThan(0);
  return text;
}

async function registerStudent(page: Page, prefix: string): Promise<void> {
  const username = `e2e-tf-${prefix}_${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
  const password = `e2e-pass-${Date.now()}`;
  await page.goto("/register");
  await page.getByTestId(TEST_IDS.FORM.INPUT("fullName")).fill("دانش‌آموز فیلتر");
  await page.getByTestId(TEST_IDS.FORM.INPUT("username")).fill(username);
  await page.getByTestId(TEST_IDS.FORM.INPUT("password")).fill(password);
  await page.getByTestId(TEST_IDS.FORM.SUBMIT("register")).click();
  await expect(page).toHaveURL(/\/profile/);
}

async function loginAs(page: Page, role: "admin" | "counselor"): Promise<void> {
  const username = `e2e_tf_${role}_${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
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

/** AC-1: every filter's label is block-stacked above its control. */
async function expectLabelAboveField(page: Page, fieldTestId: string): Promise<void> {
  const field = page.getByTestId(fieldTestId);
  await expect(field).toBeVisible();
  const label = field
    .locator("xpath=ancestor::div[.//label][1]")
    .locator("label")
    .first();
  await expect(label).toHaveCount(1);
  await expect(label).toBeVisible();
  const [labelBox, fieldBox] = await Promise.all([label.boundingBox(), field.boundingBox()]);
  if (!labelBox || !fieldBox) throw new Error(`no bounding box for ${fieldTestId}`);
  expect(labelBox.y + labelBox.height).toBeLessThanOrEqual(fieldBox.y + 1);
}

/** Enables grades (goal) and the exam list (grade + field) for a fresh student. */
async function configureStudentProfile(page: Page, goalLabel: string): Promise<void> {
  await page.goto("/profile");
  await pickOption(page, TEST_IDS.FORM.SELECT("goalType"), goalLabel);
  await pickFirstOption(page, TEST_IDS.FORM.SELECT("grade"));
  await pickFirstOption(page, TEST_IDS.FORM.SELECT("fieldOfStudy"));
  await page.getByTestId(TEST_IDS.FORM.SUBMIT("profile")).click();
  await expect(page.getByTestId(TEST_IDS.PROFILE.SAVED)).toBeVisible();
}

test.describe("table filters", () => {
  test.skip(!e2eEnabled, "E2E tests disabled. Set E2E_ENABLED=true and start services.");

  test("label above field: knowledge url param only: URL q narrows the server read", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/admin/knowledge");

    await expectLabelAboveField(page, TEST_IDS.TABLE_FILTER("knowledge", "file-type"));
    await expectLabelAboveField(page, TEST_IDS.TABLE_FILTER("knowledge", "filename"));

    const needle = `e2e-no-such-${Date.now()}`;
    await page.getByTestId(TEST_IDS.TABLE_FILTER("knowledge", "filename")).fill(needle);
    await expect(page).toHaveURL(new RegExp(`[?&]q=${needle}`));
    await expect(page.getByText("سندی یافت نشد").first()).toBeVisible();

    // A direct URL with the param alone (no interaction) must narrow the same.
    await page.goto(`/admin/knowledge?q=${needle}`);
    await expect(page.getByTestId(TEST_IDS.TABLE_FILTER("knowledge", "filename"))).toHaveValue(needle);
    await expect(page.getByText("سندی یافت نشد").first()).toBeVisible();
  });

  test("label above field: catalog q and active hit the DB, page resets, filters persist", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/admin/catalog/subjects");

    await expectLabelAboveField(page, TEST_IDS.TABLE_FILTER("catalog-subjects", "q"));
    await expectLabelAboveField(page, TEST_IDS.TABLE_FILTER("catalog-subjects", "active"));

    const needle = `e2e-no-such-${Date.now()}`;
    await page.getByTestId(TEST_IDS.TABLE_FILTER("catalog-subjects", "q")).fill(needle);
    await expect(page).toHaveURL(new RegExp(`[?&]q=${needle}`));
    await expect(page.getByText("موردی با این فیلتر پیدا نشد").first()).toBeVisible();

    await pickOption(page, TEST_IDS.TABLE_FILTER("catalog-subjects", "active"), "غیرفعال");
    await expect(page).toHaveURL(/[?&]active=inactive/);
    await expect(page).toHaveURL(new RegExp(`[?&]q=${needle}`));
    await expect(page).not.toHaveURL(/[?&]page=/);

    // Deep link only (no clicks) still filters and seeds the controls.
    await page.goto(`/admin/catalog/subjects?q=${needle}&active=inactive`);
    await expect(page.getByTestId(TEST_IDS.TABLE_FILTER("catalog-subjects", "q"))).toHaveValue(needle);
    await expect(page.getByText("موردی با این فیلتر پیدا نشد").first()).toBeVisible();
  });

  test("label above field: roster q narrows inside both partitions", async ({ page }) => {
    await loginAs(page, "counselor");
    await page.goto("/counselor/students");

    await expectLabelAboveField(page, TEST_IDS.TABLE_FILTER("roster", "q"));

    const needle = `e2e-no-such-${Date.now()}`;
    await page.getByTestId(TEST_IDS.TABLE_FILTER("roster", "q")).fill(needle);
    await expect(page).toHaveURL(new RegExp(`[?&]q=${needle}`));
    await expect(page.getByTestId(TEST_IDS.ROSTER.UNASSIGNED_SECTION)).toBeVisible();
    await expect(page.getByText("دانش‌آموزی با این جستجو پیدا نشد").first()).toBeVisible();
  });

  test("label above field: schedule subject and day round-trip through the URL", async ({ page }) => {
    await registerStudent(page, "sched");
    await page.goto("/schedule");

    await expectLabelAboveField(page, TEST_IDS.TABLE_FILTER("schedule", "subject"));
    await expectLabelAboveField(page, TEST_IDS.TABLE_FILTER("schedule", "day"));

    await pickOption(page, TEST_IDS.TABLE_FILTER("schedule", "day"), "دوشنبه");
    await expect(page).toHaveURL(/[?&]day=2/);
    await expect(page).toHaveURL(/\/(schedule)(\?|$)/);
  });

  test("label above field: exams title and status narrow the saved karnames", async ({ page }) => {
    await registerStudent(page, "exam");
    await configureStudentProfile(page, "ترمیم");
    await page.goto("/exams");

    await expectLabelAboveField(page, TEST_IDS.TABLE_FILTER("exams", "title"));
    await expectLabelAboveField(page, TEST_IDS.TABLE_FILTER("exams", "status"));

    const needle = `e2e-no-such-${Date.now()}`;
    await page.getByTestId(TEST_IDS.TABLE_FILTER("exams", "title")).fill(needle);
    await expect(page).toHaveURL(new RegExp(`[?&]q=${needle}`));

    await pickOption(page, TEST_IDS.TABLE_FILTER("exams", "status"), "دارای دروس");
    await expect(page).toHaveURL(/[?&]status=withSubjects/);
    await expect(page.getByTestId(TEST_IDS.EXAMS.RESULTS_EMPTY)).toBeVisible();
  });

  test("label above field: grades subject and status narrow the server read", async ({ page }) => {
    await registerStudent(page, "grade");
    await configureStudentProfile(page, "ترمیم");
    await page.goto("/grades");

    await expectLabelAboveField(page, TEST_IDS.TABLE_FILTER("grades", "subject"));
    await expectLabelAboveField(page, TEST_IDS.TABLE_FILTER("grades", "status"));

    await pickOption(page, TEST_IDS.TABLE_FILTER("grades", "status"), "قبول");
    await expect(page).toHaveURL(/[?&]status=pass/);
    // A fresh repairable student has no grades, so the filtered empty state wins.
    await expect(page.getByText("نمره‌ای با این فیلتر پیدا نشد.")).toBeVisible();
  });

  test("label above field and url persistence: a filter survives reload and clearing removes the param", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/admin/knowledge");

    const needle = `e2e-persist-${Date.now()}`;
    const input = page.getByTestId(TEST_IDS.TABLE_FILTER("knowledge", "filename"));
    await input.fill(needle);
    await expect(page).toHaveURL(new RegExp(`[?&]q=${needle}`));

    // Reload keeps the URL param and the same filtered result.
    await page.reload();
    await expect(page).toHaveURL(new RegExp(`[?&]q=${needle}`));
    await expect(input).toHaveValue(needle);
    await expect(page.getByText("سندی یافت نشد").first()).toBeVisible();

    // Clearing the control removes the param.
    await input.fill("");
    await expect(page).not.toHaveURL(/[?&]q=/);
  });
});
