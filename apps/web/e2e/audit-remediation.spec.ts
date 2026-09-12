import { expect, test } from "@playwright/test";

test.describe("audit remediation flows", () => {
  test("opens original links and keeps a live-shaped saved article visible", async ({ page }) => {
    await page.goto("/");

    const originalLink = page.getByRole("link", { name: /Read original article/ }).first();
    await expect(originalLink).toBeVisible();
    await expect(originalLink).toHaveAttribute("target", "_blank");
    await expect(originalLink).toHaveAttribute("href", /https:\/\//);

    const bookmark = page.getByRole("button", { name: /Save article for offline reading/ }).first();
    await bookmark.click();
    await page.getByTitle("Saved articles").click();
    await expect(page.getByRole("heading", { name: /Saved Articles \(1\)/ })).toBeVisible();
  });

  test("keeps delta citations limited to declared source IDs", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button").filter({ hasText: "Russian drone activity increased" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Supporting Citations & Evidence (2)")).toBeVisible();
    await expect(dialog.getByText("Russia Intensifies Assault as Ukraine Struggles to Hold Lines", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Russia launches overnight drone barrage on western Ukrainian infrastructure", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Ukraine and Russia establish new humanitarian corridor near Kharkiv", { exact: true })).not.toBeVisible();
  });

  test("creates a truthful local custom topic that survives a reload", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Explore", exact: true }).click();
    await page.getByRole("button", { name: "Create Custom Topic" }).click();
    await page.getByPlaceholder("e.g., Fusion Energy Commercialization").fill("Local Test Topic");
    await page.getByRole("button", { name: "Create topic" }).click();

    await expect(page).toHaveURL(/\/topic\/custom-local-test-topic-/);
    await expect(page.getByRole("heading", { name: "Local Test Topic" })).toBeVisible();
    await expect(page.getByText(/No briefing has been generated/)).toBeVisible();

    await page.reload();
    await expect(page.getByRole("heading", { name: "Local Test Topic" })).toBeVisible();
  });

  test("settings change spectrum presentation without simulating unavailable audio", async ({ page }) => {
    await page.goto("/");
    await page.getByTitle("Preferences & Settings").click();
    await page.getByRole("button", { name: "numeric" }).click();
    await page.getByText("Auto-play audio briefing").locator("..").locator("..").getByRole("checkbox").check();
    await page.getByRole("button", { name: "Done" }).click();

    await expect(page.locator('[data-spectrum-style="numeric"]').first()).toBeVisible();
    await expect(page.getByText("Audio is not available yet. Read the briefing transcript below.")).toBeVisible();
    await expect(page.locator("audio")).toHaveCount(0);
    await page.getByRole("button", { name: "Open audio briefing transcript" }).click();
    await expect(page.getByRole("dialog", { name: "Audio Briefing Transcript" })).toBeVisible();
  });
});
