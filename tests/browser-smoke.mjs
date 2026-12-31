import { chromium } from "playwright";

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const pageErrors = [];
page.on("pageerror", error => pageErrors.push(error.stack || error.message));
try {
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForSelector(".app", { timeout: 15000 });
  if (pageErrors.length) throw new Error(pageErrors.join("\n"));
  const heading = await page.locator("main.content").innerText();
  if (!heading.includes("Resumo")) throw new Error("A página principal não apresentou o Resumo.");
  console.log("Browser smoke test passed: app booted and dashboard rendered.");
} catch (error) {
  const body = await page.locator("body").innerText().catch(() => "");
  console.error("Browser smoke test failed.", error, body);
  process.exitCode = 1;
} finally {
  await browser.close();
}
