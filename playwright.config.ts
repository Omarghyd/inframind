import { defineConfig, devices } from "@playwright/test";

// Covers the parts of the golden path that don't require a live Supabase
// project: the marketing landing page and the login/signup forms (client-side
// validation only — actual sign-in calls Supabase on submit). Full
// authenticated journeys (org setup -> risk register -> interview -> ask)
// need a seeded test project and are exercised against a real Supabase
// instance in CI, not here.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run build && npm run start",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
