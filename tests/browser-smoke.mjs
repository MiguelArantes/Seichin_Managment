import { chromium } from "playwright";

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const pageErrors = [];
const consoleErrors = [];
page.on("pageerror", error => pageErrors.push(error.stack || error.message));
page.on("console", message => { if (message.type() === "error") consoleErrors.push(message.text()); });
page.on("requestfailed", request => consoleErrors.push("REQUEST FAILED "+request.url()+" "+request.failure()?.errorText));
try {
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(1000);
  const body = await page.locator("body").innerText();
  if (!body.includes("Resumo") || pageErrors.length) {
    throw new Error("Browser boot failed. PAGE ERRORS:\n"+pageErrors.join("\n")+"\nCONSOLE:\n"+consoleErrors.join("\n")+"\nBODY:\n"+body);
  }
  console.log("Browser smoke test passed.");
} catch (error) {
  console.error(error.stack || error);
  process.exitCode = 1;
} finally {
  await browser.close();
}
