import { execFileSync } from "node:child_process";

import { test, expect } from "@playwright/test";

import { TEST_IDS } from "@/constants/test-ids";

// E2E tests require a running dev server + Postgres + Chroma.
// Skip unless explicitly enabled.
const e2eEnabled = process.env.E2E_ENABLED === "true";

test.describe("knowledge flow (upload → chat → citation → delete)", () => {
  test.skip(!e2eEnabled, "E2E tests disabled. Set E2E_ENABLED=true and start services.");

  test("upload a document, chat with citation, then delete", async ({ page }) => {
    // Ingestion embeds through OpenRouter and chat streams a model answer;
    // both can take longer than the default 30s on a cold dev server.
    test.setTimeout(180_000);
    const testContent = "mr-dan e2e test document. Machine learning is a branch of AI.";
    const filename = `e2e-test-${Date.now()}.txt`;

    // /admin/knowledge needs `rag:manage`, which only admin holds. Register no
    // longer provisions one (it creates students/counselors), so bootstrap an
    // admin through the same dev script the access-control specs use.
    const username = `kf_${Date.now()}`;
    const stdout = execFileSync(
      "pnpm",
      ["exec", "tsx", "scripts/create-user.ts", username],
      { cwd: process.cwd(), encoding: "utf8" },
    );
    const password = stdout.trim().split("\n").pop() ?? "";
    expect(password.length).toBeGreaterThan(0);

    await page.goto("/login");
    await page.getByTestId(TEST_IDS.FORM.INPUT("username")).fill(username);
    await page.getByTestId(TEST_IDS.FORM.INPUT("password")).fill(password);
    await page.getByTestId(TEST_IDS.FORM.SUBMIT("login")).click();
    await expect(page).toHaveURL(/\/profile$/);

    // Go to admin knowledge page and upload via the file input
    await page.goto("/admin/knowledge");

    // Create a temp file and upload via the hidden input
    await page.setInputFiles('input[type="file"]', [
      { name: filename, mimeType: "text/plain", buffer: Buffer.from(testContent) },
    ]);

    // Ingestion runs synchronously and the list reloads when it finishes. The
    // desktop table and the mobile card list are both in the DOM; target the
    // table cell so the locator stays unique.
    await expect(page.getByRole("cell", { name: filename })).toBeVisible({
      timeout: 120_000,
    });

    // Go to chat and ask about the content
    await page.goto("/chat");
    await page.getByPlaceholder("پرسش خود را بنویسید…").fill("machine learning");
    await page.getByRole("button", { name: "ارسال" }).click();

    // Check that sources/citations appear once the stream is done.
    await expect(page.getByText("منابع:")).toBeVisible({ timeout: 120_000 });

    // Go back to admin and delete the uploaded document
    await page.goto("/admin/knowledge");
    const row = page.getByRole("row").filter({ hasText: filename }).first();
    await row.getByRole("button", { name: "حذف" }).click();

    // Verify document is gone. Mobile cards have no `-card` testid here: the
    // knowledge table is rendered without a `testId`, so only the table cell is
    // addressable.
    await expect(page.getByRole("cell", { name: filename })).toHaveCount(0, {
      timeout: 30_000,
    });
  });
});
