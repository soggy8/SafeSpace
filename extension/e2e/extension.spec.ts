import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { expect, test, chromium, type APIRequestContext, type BrowserContext, type Worker } from "@playwright/test";

const dist = resolve("dist");
const api = process.env.API_URL ?? "http://127.0.0.1:5055";

async function launch(): Promise<{ context: BrowserContext; worker: Worker; extensionId: string }> {
  const context = await chromium.launchPersistentContext("", {
    // The headless shell cannot load extensions. --headless=new uses the full browser.
    headless: false,
    args: ["--headless=new", `--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
  });
  let worker = context.serviceWorkers()[0];
  if (!worker) worker = await context.waitForEvent("serviceworker");
  await expect
    .poll(async () => worker.evaluate(async () => (await chrome.storage.local.get("schemaVersion")).schemaVersion), {
      timeout: 15_000,
    })
    .toBe(1);
  const extensionId = await worker.evaluate(() => chrome.runtime.id);
  return { context, worker, extensionId };
}

async function command(context: BrowserContext, extensionId: string, message: Record<string, unknown>) {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  const response = await page.evaluate((payload) => chrome.runtime.sendMessage(payload), message);
  await page.close();
  return response;
}

async function setPolicy(
  context: BrowserContext,
  worker: Worker,
  extensionId: string,
  patch: Record<string, unknown>,
  extra: Record<string, unknown> = {},
) {
  await worker.evaluate(
    async ({ policyPatch, storagePatch }) => {
      const stored = await chrome.storage.local.get("policy");
      const policy = { ...stored.policy, ...policyPatch };
      await chrome.storage.local.set({ policy, onboarded: true, ...storagePatch });
    },
    { policyPatch: patch, storagePatch: extra },
  );
  await command(context, extensionId, { type: "reapply" });
}

test("a blocked site lands on the blocked page and back does not reveal it", async () => {
  const { context, worker, extensionId } = await launch();
  await setPolicy(context, worker, extensionId, { blockedSites: ["example.com"] });
  const page = await context.newPage();
  await page.goto("https://example.com");
  await expect(page).toHaveURL(/blocked\.html/);
  expect(page.url()).toContain("example.com");
  const text = (await page.locator("body").innerText()).toLowerCase();
  expect(text).not.toContain("back");
  expect(text).not.toContain("support safespace");
  await page.goBack();
  await page.waitForTimeout(500);
  const after = await page.locator("body").innerText();
  expect(after).not.toContain("Example Domain");
  await context.close();
});

test("the daily limit redirects once today's seconds are used", async () => {
  const { context, worker, extensionId } = await launch();
  const key = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  await setPolicy(
    context,
    worker,
    extensionId,
    { dailyLimitMinutes: 1, blockedSites: [] },
    { usage: { [key]: { "wikipedia.org": 120 } } },
  );
  const page = await context.newPage();
  await page.goto("https://example.com");
  await expect(page).toHaveURL(/blocked\.html/);
  await expect(page.locator("#heading")).toContainText("off until");
  await context.close();
});

test("blocking survives a browser restart and the timer still counts", async () => {
  const dir = await mkdtemp(resolve(tmpdir(), "safespace-e2e-"));
  const context = await chromium.launchPersistentContext(dir, {
    headless: false,
    args: ["--headless=new", `--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
  });
  let worker = context.serviceWorkers()[0];
  if (!worker) worker = await context.waitForEvent("serviceworker");
  await expect
    .poll(async () => worker.evaluate(async () => (await chrome.storage.local.get("schemaVersion")).schemaVersion), {
      timeout: 15_000,
    })
    .toBe(1);
  const extensionId = await worker.evaluate(() => chrome.runtime.id);
  await setPolicy(context, worker, extensionId, { blockedSites: ["example.com"], dailyLimitMinutes: 120 });
  const page = await context.newPage();
  await page.goto("https://example.com");
  await expect(page).toHaveURL(/blocked\.html/);
  await context.close();

  const restarted = await chromium.launchPersistentContext(dir, {
    headless: false,
    args: ["--headless=new", `--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
  });
  let nextWorker = restarted.serviceWorkers()[0];
  if (!nextWorker) nextWorker = await restarted.waitForEvent("serviceworker");
  const again = await restarted.newPage();
  await again.goto("https://example.com");
  await expect(again).toHaveURL(/blocked\.html/);
  await again.goto("https://example.org");
  await expect(again).toHaveURL(/example\.org/);
  const alarm = await nextWorker.evaluate(async () => chrome.alarms.get("tick"));
  expect(alarm?.name).toBe("tick");
  const restartedId = await nextWorker.evaluate(() => chrome.runtime.id);
  await nextWorker.evaluate(async () => {
    await chrome.storage.local.set({ lastActivityAt: Date.now() });
  });
  const sender = await restarted.newPage();
  await sender.goto(`chrome-extension://${restartedId}/blocked.html`);
  await again.bringToFront();
  await sender.evaluate(() => chrome.runtime.sendMessage({ type: "tick" }));
  const usage = await nextWorker.evaluate(async () => JSON.stringify((await chrome.storage.local.get("usage")).usage || {}));
  expect(usage).toContain("example.org");
  await restarted.close();
  await rm(dir, { recursive: true, force: true });
});

function seedParent(): { email: string; password: string; code: string; childId: number } {
  const email = `e2e-${Date.now()}@example.com`;
  const raw = execFileSync(
    "bash",
    ["-lc", `cd ../server && DATABASE_URL='${process.env.DATABASE_URL ?? "postgresql+psycopg://safespace:safespace@localhost:5433/safespace_e2e"}' SECRET_KEY=test-secret E2E_EMAIL='${email}' .venv/bin/python -m safespace.e2e_seed`],
    { encoding: "utf8" },
  );
  return JSON.parse(raw.trim().split("\n").at(-1) || "{}");
}

async function saveBlockedSite(request: APIRequestContext, childId: number, email: string, password: string) {
  const loginPage = await request.get(`${api}/app/login`);
  const loginHtml = await loginPage.text();
  const token = loginHtml.match(/name="csrf_token" value="([^"]+)"/)?.[1];
  expect(token).toBeTruthy();
  const loggedIn = await request.post(`${api}/app/login`, {
    form: { csrf_token: token, email, password },
    maxRedirects: 0,
  });
  expect([200, 302]).toContain(loggedIn.status());
  const childPage = await request.get(`${api}/app/children/${childId}`);
  const childHtml = await childPage.text();
  const policyToken = childHtml.match(/name="csrf_token" value="([^"]+)"/)?.[1];
  expect(policyToken).toBeTruthy();
  const saved = await request.post(`${api}/app/children/${childId}/policy`, {
    form: {
      csrf_token: policyToken,
      dailyLimitMinutes: "120",
      blockedSites: "example.com",
      allowlist: "",
      blur: "on",
    },
  });
  expect(saved.ok()).toBeTruthy();
  expect(await saved.text()).toContain("Rules saved");
}

test("a dashboard rule reaches the extension and a failed sync keeps the block", async ({ request }) => {
  const seeded = seedParent();
  const { context, worker, extensionId } = await launch();
  const paired = (await command(context, extensionId, { type: "pair", code: seeded.code })) as { ok: boolean };
  expect(paired.ok).toBe(true);

  await saveBlockedSite(request, seeded.childId, seeded.email, seeded.password);
  await command(context, extensionId, { type: "sync" });
  const storedSites = await worker.evaluate(async () => {
    const stored = await chrome.storage.local.get("policy");
    return (stored.policy?.blockedSites || []).join(",");
  });
  expect(storedSites).toContain("example.com");

  const page = await context.newPage();
  await page.goto("https://example.com");
  await expect(page).toHaveURL(/blocked\.html/);

  await worker.evaluate(async () => {
    await chrome.storage.local.set({ deviceToken: "not-a-real-token" });
  });
  await command(context, extensionId, { type: "sync" });
  const offline = await worker.evaluate(async () => Boolean((await chrome.storage.local.get("offline")).offline));
  expect(offline).toBe(true);
  await page.goto("https://example.com");
  await expect(page).toHaveURL(/blocked\.html/);
  await context.close();
});
