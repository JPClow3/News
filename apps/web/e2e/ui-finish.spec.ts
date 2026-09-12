import { expect, test, type Page } from "@playwright/test";

async function expectContainedDialog(page: Page) {
  const dialog = page.getByRole("dialog").last();
  await expect(dialog).toBeVisible();
  await expect.poll(() => dialog.evaluate((element) => {
    const r = element.getBoundingClientRect();
    return r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1 && element.scrollWidth <= element.clientWidth + 1;
  })).toBe(true);
}

for (const width of [320, 390, 768, 1280]) {
  test(`reader dialogs and offline library remain usable at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error" || /Missing.*Description|requires a.*Title/.test(message.text())) errors.push(message.text()); });
    await page.goto("/");
    await page.getByRole("button", { name: "Search the ledger", exact: true }).click();
    await expectContainedDialog(page);
    await page.getByRole("textbox", { name: "Search topics, outlets and reports" }).fill("zzzznomatch");
    await expect(page.getByText(/No matching topics or articles/)).toBeVisible();
    await page.getByRole("button", { name: "Close search" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.getByRole("button", { name: "Save article for offline reading" }).first().click();
    await page.getByRole("button", { name: "Saved articles", exact: true }).click();
    await expectContainedDialog(page);
    await expect(page.getByRole("heading", { name: "Saved Articles (1)" })).toBeVisible();
    await page.getByRole("button", { name: "View Bias Analysis" }).click();
    await expectContainedDialog(page);
    await page.getByRole("dialog").last().getByRole("button", { name: "Close", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Saved Articles (1)" })).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).first().click();

    await page.getByRole("button", { name: "Explore", exact: true }).click();
    await expectContainedDialog(page);
    await page.getByRole("button", { name: "Create Custom Topic" }).click();
    await expectContainedDialog(page);
    await expect(page.getByRole("textbox", { name: "Topic name" })).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).click();
    await page.goto("/offline");
    await expect(page.getByRole("heading", { name: "Your offline library" })).toBeVisible();
    await expect(page.getByText("Russia Intensifies Assault as Ukraine Struggles to Hold Lines").last()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)).toBe(false);
    await page.screenshot({ path: testInfo.outputPath(`offline-${width}.png`), fullPage: true });
    expect(errors).toEqual([]);
  });
}

test("event filtering returns mobile readers to matching reports", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Expand development details" }).first().click();
  await page.getByRole("button", { name: "Show related reports", exact: true }).click();
  const reports = page.locator("#article-reports");
  await expect.poll(() => reports.evaluate(e => Math.round(e.getBoundingClientRect().top))).toBeLessThan(150);
  await expect(page.getByRole("button", { name: "Russia Intensifies Assault as Ukraine Struggles to Hold Lines", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /EU Finalizes/ })).toHaveCount(0);
});

test("media directory searches countries and contains its mobile map", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("/outlets");
  await page.getByRole("textbox", { name: "Search media outlets" }).fill(" united kingdom ");
  await expect(page.getByText("No outlets found")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)).toBe(false);
  await page.getByRole("button", { name: "View Reuters details" }).click();
  await expect(page.getByText("Reliability:", { exact: false }).first()).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("outlets-320.png"), fullPage: true });
});
