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
        "./src/app/main.js",
        "./src/app/navigation.js",
        "./src/app/print.js",
        "./src/app/services/background-tasks.js",
        "./src/app/services/backup-service.js",
        "./src/app/services/browser-actions.js",
        "./src/app/services/google-session.js",
        "./src/app/services/sync-controller.js",
        "./src/app/shell.js",
        "./src/app/utils.js",
        "./src/app/views/attendance.js",
        "./src/app/views/bind-attendance.js",
        "./src/app/views/bind-enrollment-handlers.js",
        "./src/app/views/bind-events.js",
        "./src/app/views/bind-finance-handlers.js",
        "./src/app/views/bind-finance.js",
        "./src/app/views/bind-graduation-handlers.js",
        "./src/app/views/bind-graduations.js",
        "./src/app/views/bind-management-handlers.js",
        "./src/app/views/bind-navigation.js",
        "./src/app/views/bind-quick-actions.js",
        "./src/app/views/bind-schedules.js",
        "./src/app/views/bind-student-handlers.js",
        "./src/app/views/bind-students.js",
        "./src/app/views/birthdays.js",
        "./src/app/views/dashboard.js",
        "./src/app/views/enrollments.js",
        "./src/app/views/events.js",
        "./src/app/views/finance.js",
        "./src/app/views/graduations.js",
        "./src/app/views/management.js",
        "./src/app/views/schedules.js",
        "./src/app/views/student-profile.js",
        "./src/app/views/students.js",
        "./src/data/repository-backups.js",
        "./src/data/repository-core.js",
        "./src/data/repository.js",
        "./src/domain/attendance-rules.js",
        "./src/domain/churn-rules.js",
        "./src/domain/debt-rules.js",
        "./src/domain/dojo-constants.js",
        "./src/domain/dojo-insights.js",
        "./src/domain/dojo.js",
        "./src/domain/enrollment-rules.js",
        "./src/domain/enrollment-service.js",
        "./src/domain/finance-service.js",
        "./src/domain/financial-rules.js",
        "./src/domain/formatters.js",
        "./src/domain/training-service.js",
        "./src/integrations/google/api.js",
        "./src/integrations/google/client.js",
        "./src/integrations/google/drive.js",
        "./src/integrations/google/oauth.js",
        "./src/integrations/google/record-codec.js",
        "./src/integrations/google/schema-validation.js",
        "./src/integrations/google/schema.js",
        "./src/integrations/google/sync.js",
        "./src/integrations/google/workbook-schema.js"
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
