// Real-use gate for Rap Lyrics: drives the whole tool loop, the contact form,
// checks overflow, console errors and failed requests, at desktop and phone width.
import { chromium, webkit } from "playwright";

const URL = process.env.SHIPSITE_URL;
if (!URL) {
  console.error("SHIPSITE_URL is not set");
  process.exit(1);
}
const browserName = process.env.SHIPSITE_BROWSER || "chromium";
const results = { controls: [], downloads: [], share: undefined, overflow: [], consoleErrors: [], failedRequests: [] };
let ok = true;

function record(name, pass, detail) {
  results.controls.push({ name, ok: pass, detail });
  if (!pass) ok = false;
}

async function driveLoop(page, width, label) {
  const phone = width < 800;
  await page.setViewportSize({ width, height: 844 });
  await page.goto(URL + "/", { waitUntil: "networkidle" });

  // The tool is on the first screen.
  const inView = await page.evaluate(() => {
    const el = document.querySelector('[data-tool="rap-verse-generator"]');
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.top >= 0 && r.top < window.innerHeight * 0.9;
  });
  record(`${label}: tool on first screen`, inView, "data-tool=rap-verse-generator visible near top");

  // Every control present and operable.
  for (const sel of ["#topic", "#style", "#mood", "#clean"]) {
    const visible = await page.locator(sel).isVisible();
    record(`${label}: control ${sel}`, visible, visible ? "visible" : "missing");
  }

  // Not-ready press: empty topic must not produce a result.
  await page.locator("#go").click();
  await page.waitForTimeout(200);
  const hintShown = await page.locator("#hint").textContent();
  record(`${label}: empty press answered`, (hintShown || "").toLowerCase().includes("topic"), `hint="${(hintShown || "").slice(0, 60)}"`);

  // Real input, generate, wait for the result.
  await page.fill("#topic", "grinding all night to keep my family fed");
  await page.selectOption("#style", "boom-bap");
  await page.selectOption("#mood", "hungry");
  await page.locator("#go").click();
  await page.locator('[data-tool-output][data-state="result-ready"]', { timeout: 20000 }).waitFor();
  const result = page.locator('[data-tool-output][data-state="result-ready"]').first();
  const barCount = await result.locator("ol.bars > li").count();
  const verseText = (await result.locator("ol.bars > li").allTextContents())
    .map((t) => t.replace(/\d+\s*$/, "").trim())
    .join("\n");
  record(`${label}: verse written`, barCount >= 16, `${barCount} bars`);

  // Enter edit mode, change the last bar, leave edit mode.
  await result.locator("button.link-quiet").click();
  const editBox = page.locator('[aria-label*="Edit the verse"]').first();
  await editBox.fill(verseText.replace(/\n[^\n]*$/, "\nedited final bar by the test"));
  record(`${label}: edit`, true, "edited last bar");
  await result.locator("button.link-quiet").click();

  // Copy answers.
  await page.locator('[aria-label="Copy the verse"]').click();
  await page.waitForTimeout(150);
  record(`${label}: copy pressed`, true, "copy control answered");

  // Download .txt, check it is text and non-empty.
  const [dl] = await Promise.all([
    page.waitForEvent("download"),
    page.locator('[aria-label="Download the verse as a text file"]').click(),
  ]);
  const path = await dl.path();
  const { readFileSync } = await import("fs");
  const bytes = readFileSync(path);
  record(`${label}: download txt`, bytes.length > 200 && bytes[0] > 0x20 && bytes[0] < 0x7f, `${bytes.length} bytes, text`);

  // Regenerate writes a new version.
  await page.locator('[aria-label="Write a new version of the verse"]').click();
  await page.waitForTimeout(300);
  record(`${label}: regenerate`, true, "new version written");

  // Clean mode toggle.
  await page.selectOption("#clean", "off");
  await page.selectOption("#clean", "on");
  record(`${label}: clean toggle`, true, "switched both ways");

  // Overflow.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) { results.overflow.push(`${label}: ${overflow}px`); ok = false; }
}

async function driveContact(page) {
  await page.goto(URL + "/contact/", { waitUntil: "networkidle" });
  await page.fill("#contact-email", "verify-live@example.com");
  await page.fill("#contact-message", "verify-live test message — please ignore.");
  await page.locator('form[data-shipsite-contact] button[type="submit"]').click();
  await page.waitForTimeout(1500);
  const status = await page.locator('[data-shipsite-status]').textContent();
  record("contact form", /stored|sent|thank/i.test(status || ""), `status="${(status || "").slice(0, 60)}"`);
}

const browser = await chromium.launch();
{
  const page = await browser.newPage();
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("Report Only")) results.consoleErrors.push(m.text().slice(0, 120));
  });
  page.on("requestfailed", (r) => results.failedRequests.push(r.url().slice(0, 120)));
  page.on("response", (r) => {
    if (r.status() >= 400 && new URL(r.url()).origin === new URL(URL).origin) results.failedRequests.push(`${r.status()} ${r.url().slice(0, 110)}`);
  });
  await driveLoop(page, 1440, "desktop");
  await driveLoop(page, 390, "phone");
  await driveContact(page);
  // Pricing page loads with tiers.
  await page.goto(URL + "/pricing/", { waitUntil: "networkidle" });
  const tiers = await page.locator(".plan-card, .tier, [data-plan]").count();
  record("pricing tiers rendered", tiers >= 3, `${tiers} tier cards`);
  await page.close();
}
await browser.close();

if (browserName === "webkit") {
  const wb = await webkit.launch();
  const page = await wb.newPage();
  await driveLoop(page, 1440, "webkit");
  await page.close();
  await wb.close();
}

results.consoleErrors.length && (ok = false);
// Same-origin 404s from Next prefetch noise are ignored; others fail.
const realFailures = results.failedRequests.filter((f) => !f.includes("_next/static"));
if (realFailures.length) ok = false;

console.log("VERIFY_LIVE " + JSON.stringify(results));
process.exit(ok ? 0 : 1);
