import { defineConfig, devices } from "@playwright/test";

const packageManager = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
const externalBaseURL = process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: externalBaseURL ?? "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: externalBaseURL ? undefined : {
    // Production server: immune to NODE_ENV quirks that break `next dev`
    // Tailwind processing, and closer to real usage.
    // Use the Windows executable explicitly; resolving the PowerShell shim
    // here can leave Playwright waiting even after the build has completed.
    command: `${packageManager} run build && ${packageManager} exec next start`,
    // Keep the production-style E2E server deterministic without allowing
    // this opt-in fixture mode to become the default production behavior.
    env: { NEWS_ALLOW_FIXTURE_FALLBACK: "1" },
    url: "http://localhost:3000",
    reuseExistingServer: true,
    // Next's production build is CPU-bound on the shared Windows workspace;
    // give the server enough time to finish before Playwright starts polling.
    timeout: 180_000,
  },
});
