import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

const isCI = Boolean(process.env.CI) && process.env.CI !== "false" && process.env.CI !== "0";

export default defineConfig({
  testDir: "./tests/e2e",
  // Backend giả giữ trạng thái trong bộ nhớ ⇒ chạy tuần tự để các kịch bản không giẫm lên nhau
  fullyParallel: false,
  workers: 1,
  // CI: thử lại 1 lần cho các lần flake do mạng/khởi động server, chặn test.only lọt vào pipeline
  retries: isCI ? 1 : 0,
  forbidOnly: isCI,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run dev -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    // Dùng lại server dev đang chạy khi làm ở máy; trên CI luôn khởi động server sạch
    reuseExistingServer: !isCI,
    timeout: 120_000,
    env: {
      API_BASE_URL: process.env.API_BASE_URL ?? "http://localhost:3001/api/v1",
      MOCK_API: "1",
      MOCK_MAX_ITEMS: "4",
    },
  },
});
