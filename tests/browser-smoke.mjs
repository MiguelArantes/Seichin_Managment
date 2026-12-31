import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  const response = await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  assert.equal(response?.status(), 200, "Homepage did not load");
  await page.locator("#app .app").waitFor({ timeout: 15000 });
  assert.equal(await page.locator("#app .boot-error").count(), 0, "Startup error screen was rendered");

  for (const [section, heading] of [
    ["students", "Alunos"],
    ["attendance", "Presenças"],
    ["finance", "Financeiro"],
    ["events", "Estágios e competições"],
    ["graduations", "Graduações"],
    ["schedules", "Horários e turmas"],
    ["management", "Definições"]
  ]) {
    await page.locator(`[data-nav="${section}"]`).click();
    await page.getByRole("heading", { name: heading, exact: true }).waitFor({ timeout: 10000 });
  }
  assert.deepEqual(pageErrors, [], "Uncaught browser errors detected");
  console.log("Browser smoke test passed: startup and 7 primary sections.");
} finally {
  await browser.close();
}
