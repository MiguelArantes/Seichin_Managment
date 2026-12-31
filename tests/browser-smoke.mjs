import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => { if (message.type() === "error") consoleErrors.push(message.text()); });
  const response = await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  assert.equal(response?.status(), 200, "Homepage did not load");
  await page.waitForFunction(() => document.querySelector("#app .app, #app .boot-error, #app > .boot"), { timeout: 15000 });
  const app = await page.locator("#app").innerText();
  if (await page.locator("#app .app").count() !== 1) {
    const moduleDiagnostics = await page.evaluate(async () => {
      const paths = [
        "./src/app/shell.js",
        "./src/app/views/bind-attendance.js",
        "./src/app/views/bind-management-handlers.js",
        "./src/app/views/bind-student-handlers.js",
        "./src/app/views/bind-finance-handlers.js",
        "./src/app/views/bind-events.js",
        "./src/app/views/bind-schedules.js",
        "./src/app/views/bind-graduation-handlers.js",
        "./src/app/views/bind-enrollment-handlers.js",
        "./src/app/views/bind-navigation.js",
        "./src/app/views/bind-quick-actions.js"
      ];
      const result = [];
      for (const path of paths) {
        try { await import(path + "?diagnostic=1"); }
        catch (error) { result.push(path + ": " + (error.stack || error.message)); }
      }
      return result;
    });
    assert.fail(`Application did not render. Screen: ${app}\\nBrowser errors: ${pageErrors.join(" | ")}\\nConsole: ${consoleErrors.join(" | ")}\\nModule diagnostics: ${moduleDiagnostics.join(" | ")}`);
  }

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
