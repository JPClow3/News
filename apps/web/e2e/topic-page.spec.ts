import { expect, test } from "@playwright/test";

test.describe("Signal Ledger UI & UX", () => {
  test("renders executive briefing, deltas, developments, audio player and 4-panel analysis", async ({ page }) => {
    await page.goto("/");

    // 1. Topic Hero & Breadcrumbs
    await expect(page.getByRole("heading", { name: /Russia–Ukraine War/ })).toBeVisible();
    await expect(page.getByText("Today's situation")).toBeVisible();
    await expect(page.getByText("Audio briefing")).toBeVisible();
    await expect(page.getByText("Audio is not available yet. Read the briefing transcript below.")).toBeVisible();

    // 2. Deltas List
    await expect(page.getByText("Russian drone activity increased")).toBeVisible();
    await expect(page.getByText("Front line around Pokrovsk largely unchanged")).toBeVisible();

    // 3. Clustered Developments Table
    await expect(page.getByText("Major developments")).toBeVisible();
    await expect(page.getByText("Russian drone attack")).toBeVisible();

    // 4. Articles List & Search
    const firstArticle = page.getByRole("button").filter({
      hasText: "Russia Intensifies Assault as Ukraine Struggles to Hold Lines",
    });
    await expect(firstArticle).toBeVisible();

    // 5. Open 4-Panel Analysis Sheet
    await firstArticle.click();
    await expect(page.getByText("Multi-Dimensional Analysis", { exact: true })).toBeVisible();
    await expect(page.getByText(/Panel 1: Political Framing/)).toBeVisible();
    await expect(page.getByText(/More neutral than The New York Times/)).toBeVisible();
    await expect(page.getByText(/Panel 2: Language & Tone/)).toBeVisible();
    await expect(page.getByText(/Panel 3: Source Quality/)).toBeVisible();
    await expect(page.getByText("Named sources")).toBeVisible();
    await expect(page.getByText(/Panel 4: Compared With Other Reporting/)).toBeVisible();

    // Test Reader Mode Tab inside Analysis Sheet
    const readerTab = page.getByRole("button", { name: "Reader Mode" });
    if (await readerTab.isVisible()) {
      await readerTab.click();
      await expect(page.getByText("Article Reader View")).toBeVisible();
    }

    // Close Analysis Sheet
    await page.getByRole("button", { name: "Close" }).first().click();
  });

  test("topic switcher navigates across followed topics", async ({ page }) => {
    await page.goto("/");

    const aiTopicLink = page.getByRole("link", { name: /AI Safety & Frontier Antitrust/ });
    await expect(aiTopicLink).toBeVisible();
    await aiTopicLink.click();

    await expect(page).toHaveURL(/.*\/topic\/ai-regulation/);
    await expect(page.getByRole("heading", { name: /AI Safety & Frontier Antitrust/ })).toBeVisible();
    await expect(page.getByText(/EU AI Office publishes first compliance code/)).toBeVisible();
  });

  test("media bias & reliability spectrum page", async ({ page }) => {
    await page.goto("/outlets");

    await expect(page.getByRole("heading", { name: /Media Bias & Reliability Map/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Global Media Spectrum", exact: true })).toBeVisible();
    await expect(page.getByText("Reuters").first()).toBeVisible();
    await expect(page.getByText("Associated Press").first()).toBeVisible();
    await expect(page.getByText("The Wall Street Journal").first()).toBeVisible();
  });

  test("interactive article filtering and search", async ({ page }) => {
    await page.goto("/");

    // Search filter
    const searchInput = page.getByPlaceholder("Search reports…");
    await expect(searchInput).toBeVisible();
    await searchInput.fill("Reuters");

    await expect(page.getByText("Russia launches overnight drone barrage on western Ukrainian infrastructure")).toBeVisible();
    await expect(page.getByText("Russia Intensifies Assault as Ukraine Struggles to Hold Lines")).not.toBeVisible();

    // Clear search
    await searchInput.fill("");
    await expect(page.getByText("Russia Intensifies Assault as Ukraine Struggles to Hold Lines")).toBeVisible();
  });

  test("delta inspection modal", async ({ page }) => {
    await page.goto("/");

    // Click on a delta item
    const deltaButton = page.getByRole("button").filter({ hasText: "Russian drone activity increased" });
    await expect(deltaButton).toBeVisible();
    await deltaButton.click();

    // Modal opens showing analysis context and citations
    await expect(page.getByText("Analysis & Context")).toBeVisible();
    await expect(page.getByText("Supporting Citations & Evidence")).toBeVisible();
  });

  test("health check endpoint returns status ok", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
    const json = await response.json();
    expect(json.status).toBe("ok");
    expect(json.service).toBe("news");
    expect(json.timestamp).toBeDefined();
  });

  test("Signal Ledger shell stays branded and readable at narrow widths", async ({ browser }) => {
    for (const width of [320, 390, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const consoleErrors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") consoleErrors.push(message.text());
      });

      await page.goto("/");
      await expect(page.getByRole("link", { name: "Signal Ledger home" })).toBeVisible();
      if (width >= 640) {
        await expect(page.getByRole("img", { name: "Signal Ledger" })).toBeVisible();
      }

      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(hasHorizontalOverflow, `horizontal overflow at ${width}px`).toBe(false);
      expect(consoleErrors, `console errors at ${width}px`).toEqual([]);
      await page.close();
    }
  });

  test("important compact controls keep touch targets and state semantics", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto("/");

    const refresh = page.getByRole("button", { name: "Refresh briefing" });
    const expand = page.getByRole("button", { name: "Expand development details" }).first();
    const grid = page.getByRole("button", { name: "Grid view" });
    const list = page.getByRole("button", { name: "List view" });

    for (const control of [refresh, expand, grid, list]) {
      const size = await control.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      });
      expect(size.width, "control width").toBeGreaterThanOrEqual(36);
      expect(size.height, "control height").toBeGreaterThanOrEqual(36);
    }

    await expect(grid).toHaveAttribute("aria-pressed", "false");
    await expect(list).toHaveAttribute("aria-pressed", "true");
    await expect(expand).toHaveAttribute("aria-expanded", "false");
  });
});
