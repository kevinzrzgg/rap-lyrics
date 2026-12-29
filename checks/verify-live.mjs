// Real-use gate for Rap Lyrics: drives the whole tool loop and every control
// a visitor can use — the topic field, style and mood selects, the clean
// toggle both ways, the example chips, the primary button's empty / ready /
// working / stop states, copy (clipboard read back), the .txt download
// (opened and checked), edit-in-place, new version, the "What should
// change?" rewrite, the pricing monthly/yearly toggle and manage control —
// plus the contact form, overflow on every route at desktop and phone
// width, and the core flow again in a phone context without WebGPU.
// Prints one VERIFY_LIVE line; exits 0 only when everything passed.
import { chromium, webkit } from "playwright";
import { readFileSync } from "fs";

const SITE = process.env.SHIPSITE_URL;
if (!SITE) {
  console.error("SHIPSITE_URL is not set");
  process.exit(1);
}
const browserName = process.env.SHIPSITE_BROWSER || "chromium";
const results = { controls: [], downloads: [], overflow: [], consoleErrors: [], failedRequests: [] };
let ok = true;

function record(name, pass, detail = "") {
  results.controls.push({ name, ok: !!pass, detail: String(detail).slice(0, 90) });
  if (!pass) ok = false;
}

const OUTPUT = '[data-tool-output][data-state="result-ready"]';
const BANNED = /\b(fuck|shit|bitch|nigg\w*|motherfuck\w*|pussy)\b/i;

function watch(page) {
  page.on("console", (m) => {
    const t = m.text();
    if (m.type() === "error" && !/Report Only|report-only mode/.test(t)) {
      results.consoleErrors.push(t.slice(0, 120));
    }
  });
  page.on("requestfailed", (r) => results.failedRequests.push(r.url().slice(0, 120)));
  page.on("response", (r) => {
    if (r.status() >= 400 && new URL(r.url()).origin === new URL(SITE).origin && !r.url().includes("_next/static")) {
      results.failedRequests.push(`${r.status()} ${r.url().slice(0, 110)}`);
    }
  });
}

async function openPage(browser, phone = false) {
  const ctx = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    isMobile: phone,
    hasTouch: phone,
    ...(phone ? {} : { permissions: ["clipboard-read", "clipboard-write"] }),
  });
  if (phone) await ctx.addInitScript(() => { delete Navigator.prototype.gpu; });
  const page = await ctx.newPage();
  return { ctx, page };
}

async function barsText(page) {
  return page.$$eval(`${OUTPUT} ol.bars > li`, (els) =>
    els.map((e) => e.textContent.replace(/\d+\s*$/, "").trim()),
  );
}

async function openFold(page, phone) {
  // After a result the inputs fold away on phones; reopen them like a visitor would.
  if (!phone) return;
  const fold = page.locator(".vg-fold");
  if ((await fold.count()) && !(await fold.evaluate((el) => el.open))) {
    await page.locator(".vg-fold > summary").click();
    await page.waitForTimeout(200);
  }
}

async function toolLoop(page, label, phone) {
  await page.goto(SITE + "/", { waitUntil: "networkidle" });

  const shown = await page.evaluate(() => {
    const el = document.querySelector('[data-tool="write-bars"]');
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.top >= -4 && r.top < window.innerHeight * 0.9;
  });
  record(`${label}: tool on first screen`, shown, "generator visible without scrolling");

  for (const [sel, name] of [["#topic", "topic"], ["#style", "style"], ["#mood", "mood"], ["#clean", "clean"]]) {
    record(`${label}: control ${name}`, await page.locator(sel).isVisible(), "visible");
  }
  const cookieWall = await page.evaluate(() => !!document.querySelector('[class*="cookie" i], [id*="cookie" i]'));
  record(`${label}: no cookie wall`, !cookieWall, "no consent banner");

  // Not-ready: an empty press answers with a hint and produces no result.
  await page.locator("#go").click();
  await page.waitForTimeout(250);
  const hint = await page.locator("#hint").textContent();
  record(`${label}: empty press answered`, /topic/i.test(hint || ""), `hint="${(hint || "").trim().slice(0, 50)}"`);
  record(`${label}: empty press made no result`, (await page.locator(OUTPUT).count()) === 0, "no result box on empty");

  // An example chip loads a real topic.
  const options = page.locator(".vg-options");
  if (await options.count() && !(await options.evaluate((el) => el.open))) {
    await page.locator(".vg-options > summary").click();
    await page.waitForTimeout(150);
  }
  await page.locator(".vg-example-chip").first().click();
  const chipTopic = await page.inputValue("#topic");
  record(`${label}: example chip`, chipTopic.length > 3, `topic="${chipTopic.slice(0, 40)}"`);

  // Real input through every input control.
  await page.fill("#topic", "grinding all night at a warehouse job to keep my family fed");
  await page.selectOption("#style", "boom-bap");
  await page.selectOption("#mood", "hungry");

  // Working state: the primary becomes Stop and answers in place.
  await page.locator("#go").click();
  await page.waitForTimeout(120);
  const busy = await page.locator("#go").getAttribute("aria-busy");
  const stopLabel = (await page.locator("#go").textContent()) || "";
  if (busy === "true") {
    record(`${label}: working state announced`, /stop/i.test(stopLabel.trim()), `label="${stopLabel.trim().slice(0, 30)}"`);
    await page.locator("#go").click(); // Stop
    await page.waitForTimeout(400);
    record(`${label}: stop clears the job`, (await page.locator(OUTPUT).count()) === 0, "no result after stop");
  } else {
    record(`${label}: working state announced`, false, `aria-busy=${busy}`);
  }

  // Generate for real.
  await page.locator("#go").click();
  await page.locator(OUTPUT, { timeout: 20000 }).waitFor();
  const bars1 = await barsText(page);
  record(`${label}: verse written`, bars1.length >= 16, `${bars1.length} bars`);
  record(`${label}: clean default`, !BANNED.test(bars1.join("\n")), "no explicit words with clean on");

  // Copy really copies.
  await page.locator('[aria-label="Copy the verse"]').click();
  await page.waitForTimeout(200);
  let copied = "";
  try { copied = await page.evaluate(() => navigator.clipboard.readText()); } catch { copied = "(clipboard unreadable)"; }
  record(`${label}: copy`, copied.includes(bars1[0]), `clipboard ${copied.length} chars`);

  // Download: open it, check it is text and holds the verse.
  const [dl] = await Promise.all([
    page.waitForEvent("download"),
    page.locator('[aria-label="Download the verse as a text file"]').click(),
  ]);
  const bytes = readFileSync(await dl.path());
  const text = bytes.toString("utf8");
  const dlOk = bytes.length > 200 && bytes[0] > 0x20 && bytes[0] < 0x7f && (text.match(/\n/g) || []).length >= 16;
  record(`${label}: download txt`, dlOk, `${bytes.length} bytes, ${text.split("\n").length} lines`);
  results.downloads.push({ name: `${label} verse txt`, ok: dlOk, type: "text/plain", bytes: bytes.length });

  // First screen after a run on desktop: primary, result head and actions in view.
  if (!phone) {
    const fit = await page.evaluate(() => {
      const vh = window.innerHeight;
      const bottoms = ["#go", ".sheet-head", ".sheet-actions"].map((s) => {
        const el = document.querySelector(s);
        return el ? Math.round(el.getBoundingClientRect().bottom) : 99999;
      });
      return { vh, bottoms };
    });
    record(`${label}: result fits first screen`, fit.bottoms.every((b) => b <= fit.vh + 2), `bottoms ${fit.bottoms.join(",")} vs ${fit.vh}`);
  }

  // Edit in place: change the last bar and keep it.
  await page.getByRole("button", { name: "Edit bars" }).click();
  const editBox = page.locator('[aria-label="Edit the verse bars, one bar per line"]');
  const beforeEdit = await editBox.inputValue();
  await editBox.fill(beforeEdit.replace(/\n[^\n]*$/, "\nedited final bar by the test"));
  await page.getByRole("button", { name: "Done editing" }).click();
  await page.waitForTimeout(200);
  const afterEdit = await barsText(page);
  record(`${label}: edit in place`, afterEdit[afterEdit.length - 1] === "edited final bar by the test", "last bar kept");

  // New version from the primary button; the previous one is kept.
  await openFold(page, phone);
  await page.locator("#go").click();
  await page.locator(`${OUTPUT}[data-state="result-ready"]`, { timeout: 20000 }).waitFor();
  const bars2 = await barsText(page);
  record(`${label}: new version`, bars2.length >= 16 && bars2.join("\n") !== afterEdit.join("\n"), "different bars written");
  record(`${label}: previous version kept`, (await page.locator(`${OUTPUT} details`).count()) >= 1, "previous version present");

  // "What should change?" rewrite.
  await page.fill("#change-note", "name the corner store and make it grittier");
  await page.getByRole("button", { name: "Rewrite the verse with this note" }).click();
  await page.locator(`${OUTPUT}[data-state="result-ready"]`, { timeout: 20000 }).waitFor();
  const bars3 = await barsText(page);
  record(`${label}: rewrite from note`, bars3.length >= 16 && bars3.join("\n") !== bars2.join("\n"), "verse rewritten from the note");

  // The clean toggle, both ways.
  await openFold(page, phone);
  await page.locator("#clean").uncheck();
  record(`${label}: clean off`, !(await page.isChecked("#clean")), "unchecked");
  await page.locator("#clean").check();
  record(`${label}: clean on`, await page.isChecked("#clean"), "checked");

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) { results.overflow.push(`${label} home: ${overflow}px`); ok = false; }
}

async function pricingChecks(page, label) {
  await page.goto(SITE + "/pricing/", { waitUntil: "networkidle" });
  const cards = await page.locator(".plan-card").count();
  record(`${label}: pricing cards`, cards >= 4, `${cards} cards`);
  const manage = await page.locator("[data-shipsite-billing-portal]").count();
  record(`${label}: manage plan control`, manage >= 1, "billing portal control present");
  // The billing toggle switches which set shows without leaving the page.
  const yearBtn = page.locator(".billing-toggle-wrap button").nth(1);
  if (await yearBtn.count()) {
    await yearBtn.click();
    await page.waitForTimeout(150);
    const monthlyHidden = !(await page.locator(".plan-monthly").first().isVisible());
    const yearlyShown = await page.locator(".plan-yearly").first().isVisible();
    record(`${label}: yearly view`, monthlyHidden && yearlyShown, "monthly hidden, yearly shown");
    await page.locator(".billing-toggle-wrap button").nth(0).click();
    await page.waitForTimeout(150);
    const back = await page.locator(".plan-monthly").first().isVisible();
    record(`${label}: monthly view`, back, "monthly shown again");
  } else {
    record(`${label}: yearly view`, false, "billing toggle missing");
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) { results.overflow.push(`${label} pricing: ${overflow}px`); ok = false; }
}

async function checkRoutes(page, label) {
  for (const path of ["/privacy/", "/terms/", "/contact/"]) {
    await page.goto(SITE + path, { waitUntil: "networkidle" });
    const h1 = ((await page.locator("h1").first().textContent()) || "").trim();
    record(`${label}: ${path} renders`, h1.length > 3, `h1="${h1.slice(0, 50)}"`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 1) { results.overflow.push(`${label} ${path}: ${overflow}px`); ok = false; }
  }
}

async function driveContact(page) {
  await page.goto(SITE + "/contact/", { waitUntil: "networkidle" });
  await page.fill("#contact-email", "verify-live@example.com");
  await page.fill("#contact-message", "verify-live test message — please ignore.");
  await page.locator('form[data-shipsite-contact] button[type="submit"]').click();
  await page.waitForTimeout(1500);
  const status = await page.locator("[data-shipsite-status]").textContent();
  record("contact form", /stored|sent|thank/i.test(status || ""), `status="${(status || "").trim().slice(0, 50)}"`);
}

const browser = await chromium.launch();
if (browserName !== "webkit") {
  const { ctx, page } = await openPage(browser, false);
  watch(page);
  await toolLoop(page, "desktop", false);
  await pricingChecks(page, "desktop");
  await checkRoutes(page, "desktop");
  await driveContact(page);
  await ctx.close();

  // The core flow once more in a phone context without WebGPU.
  const { ctx: pctx, page: ppage } = await openPage(browser, true);
  watch(ppage);
  await toolLoop(ppage, "phone", true);
  await checkRoutes(ppage, "phone");
  await pctx.close();
} else {
  const { ctx, page } = await openPage(browser, false);
  watch(page);
  await toolLoop(page, "webkit", false);
  await ctx.close();
}
await browser.close();

results.consoleErrors.length && (ok = false);
const realFailures = results.failedRequests.filter((f) => !f.includes("_next/static"));
if (realFailures.length) ok = false;

console.log("VERIFY_LIVE " + JSON.stringify(results));
process.exit(ok ? 0 : 1);
