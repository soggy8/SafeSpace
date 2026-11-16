import { defineConfig } from "@playwright/test";

const api = process.env.API_URL ?? "http://127.0.0.1:5055";

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  workers: 1,
  webServer: {
    command: "bash ../scripts/e2e-server.sh",
    url: `${api}/healthz`,
    timeout: 60_000,
    reuseExistingServer: false,
  },
  use: { baseURL: api },
});
