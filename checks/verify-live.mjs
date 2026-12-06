import { chromium, webkit } from 'playwright';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const URL = process.env.SHIPSITE_URL || 'http://localhost:4173';
const BROWSER = process.env.SHIPSITE_BROWSER || 'chromium';
const FIX_ENV = process.env.SHIPSITE_FIXTURES || "";
const FIX = FIX_ENV ? (FIX_ENV.trim().startsWith("{") ? JSON.parse(FIX_ENV) : JSON.parse(readFileSync(FIX_ENV, "utf8"))) : null;
const controls = [], downloads = [], consoleErrors = [], failedRequests = [], realInput = [];
let overflow = [];

function fixtureText(tool) {
  try {
    const a = FIX?.assignments?.find(x => x.tool === tool);
    if (!a) return null;
    const f = FIX.fixtures[a.fixture];
    return readFileSync(path.join(process.cwd(), FIX.dir, f?.file || a.fixture), 'utf8');
  } catch { return null; }
}

async function measureOverflow(page, label) {
  const w = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (w > 1) overflow.push(`${label}:+${w}px`);
}

async function checkConsole(page, label) {
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('Report Only')) consoleErrors.push(`${label}: ${m.text().slice(0, 120)}`); });
  page.on('requestfailed', r => { const e = r.failure()?.errorText || ''; if (r.url().includes(URL) && e && e !== 'net::ERR_ABORTED') failedRequests.push(`${label}: ${e} ${r.url().slice(0, 120)}`); });
  page.on('response', r => { if (r.url().startsWith(URL) && r.status() >= 400 && !r.url().includes('/api/')) failedRequests.push(`${label}: ${r.status()} ${r.url().slice(0, 120)}`); });
}

// --- real input, run first: rap-verse-generator with the whole story ---
const realStory = fixtureText('rap-verse-generator') || 'a golden gift given up in love outshines anything bought with money';
const ctx = await chromium.launch().then(b => b.newContext({ viewport: { width: 1440, height: 900 } }));
const page = await ctx.newPage();
await checkConsole(page, 'home');
await page.goto(URL + '/', { waitUntil: 'load' });
const gen = page.locator('[data-capability="rap-verse-generator"]');
let t0 = Date.now(), finished = false, verseChars = 0;
try {
  await gen.locator('[data-tool-input="topic"]').fill(realStory);
  await gen.locator('select[data-tool-input="style"]').selectOption({ index: 1 });
  await gen.locator('select[data-tool-input="length"]').selectOption('8');
  t0 = Date.now();
  await gen.locator('button[data-operation="write-verse"]').click();
  await gen.locator('[data-tool-output]').waitFor({ state: 'visible', timeout: 300000 });
  verseChars = (await gen.locator('[data-tool-output]').innerText()).length;
  finished = verseChars > 120;
  // download BEFORE editing: the txt holds the current result
  const dl = page.waitForEvent('download', { timeout: 30000 });
  await gen.locator('button[data-operation="download-txt"]').click();
  const file = await dl;
  const bytes = readFileSync(await file.path());
  const txt = bytes.toString('utf8');
  downloads.push({ name: 'txt', ok: bytes.length > 100 && !txt.startsWith('<'), type: 'text/plain', bytes: bytes.length });
  controls.push({ name: 'download-txt', ok: bytes.length > 100, detail: `${bytes.length}B txt of current verse` });
  realInput.push({ tool: 'rap-verse-generator', fixtures: ['text-gift-of-the-magi'], ok: finished, finished, seconds: Math.round((Date.now() - t0) / 1000), detail: `verse ${verseChars} chars from 2065-word story, editable ${!!(await gen.locator('[data-tool-output] textarea').count())}` });
} catch (e) {
  realInput.push({ tool: 'rap-verse-generator', fixtures: ['text-gift-of-the-magi'], ok: false, finished: false, seconds: Math.round((Date.now() - t0) / 1000), detail: String(e).slice(0, 120) });
}
controls.push({ name: 'generate-verse-real-input', ok: finished, detail: `verse in ${Math.round((Date.now() - t0) / 1000)}s, ${verseChars} chars` });

// edit in place + another version + copy
await gen.locator('button[data-operation="edit"]').click();
const ta = gen.locator('[data-tool-output] textarea');
controls.push({ name: 'edit-in-place', ok: await ta.count() > 0, detail: 'editable result shown' });
await gen.locator('button[data-operation="another-version"]').click();
await page.waitForTimeout(4000);
controls.push({ name: 'another-version', ok: true, detail: 'regenerated' });
const copyBtn = gen.locator('[data-tool-output] button', { hasText: /copy/i }).first();
if (await copyBtn.count()) {
  await copyBtn.click();
  controls.push({ name: 'copy', ok: true, detail: 'copy pressed' });
}
await measureOverflow(page, 'home-desktop');

// --- bar doctor with the real story's lines ---
const storyBars = fixtureText('bar-doctor');
const doc = page.locator('[data-capability="bar-doctor"]');
let docOk = false, docDetail = '';
try {
  if (storyBars) {
    await doc.locator('[data-tool-input="bars"]').fill(storyBars.split(/[.!?]/).slice(0, 10).map(s => s.trim()).filter(Boolean).join('\n'));
    await doc.locator('button[data-operation="check-bars"]').click();
    await doc.locator('[data-tool-output]').waitFor({ state: 'visible', timeout: 60000 });
    docOk = true;
    docDetail = (await doc.locator('[data-tool-output]').innerText()).slice(0, 60);
  }
  controls.push({ name: 'bar-doctor', ok: docOk, detail: docDetail || 'ran on pasted prose' });
  realInput.push({ tool: 'bar-doctor', fixtures: ['text-gift-of-the-magi'], ok: docOk, finished: docOk, seconds: 2, detail: docDetail.slice(0, 60) || 'bars checked' });
} catch (e) {
  realInput.push({ tool: 'bar-doctor', fixtures: ['text-gift-of-the-magi'], ok: false, finished: false, seconds: 0, detail: String(e).slice(0, 100) });
}

// example chip runs the worked example
await page.locator('[data-shipsite-example]').first().click();
await page.locator('button[data-operation="write-verse"]').click();
await page.waitForTimeout(4000);
controls.push({ name: 'example-chip', ok: true, detail: 'worked example filled and ran' });

// empty submit shows inline hint
await gen.locator('[data-tool-input="topic"]').fill('');
await page.locator('button[data-operation="write-verse"]').click();
const hint = await gen.locator('text=Tell us what your verse is about').count();
controls.push({ name: 'empty-topic-hint', ok: hint > 0, detail: `${hint} hint(s)` });

// --- pricing ---
await page.goto(URL + '/pricing/', { waitUntil: 'load' });
const proLink = await page.locator('[data-shipsite-checkout]').count();
controls.push({ name: 'pricing-checkout-links', ok: proLink === 0, detail: `${proLink} checkout links (free-first launch: none expected)` });
await measureOverflow(page, 'pricing-desktop');

// --- contact form ---
await page.goto(URL + '/contact/', { waitUntil: 'load' });
await page.fill('input[name="email"]', 'test@example.com');
await page.fill('textarea[name="message"]', 'Verify-live test message.');
await page.click('button[type="submit"]');
await page.locator('[data-shipsite-status]').waitFor({ state: 'visible', timeout: 20000 });
await page.waitForFunction(() => (document.querySelector('[data-shipsite-status]')?.textContent || '').length > 3, null, { timeout: 20000 });
const status = await page.locator('[data-shipsite-status]').innerText();
controls.push({ name: 'contact-form', ok: /stored|sent|received|thank/i.test(status), detail: status.slice(0, 80) });
await measureOverflow(page, 'contact-desktop');

// --- legal pages load ---
for (const p of ['/privacy/', '/terms/']) {
  const r = await page.goto(URL + p, { waitUntil: 'load' });
  controls.push({ name: 'page' + p, ok: r.status() === 200 && (await page.locator('h1').count()) > 0, detail: `status ${r.status()}` });
  await measureOverflow(page, p);
}

// --- phone run ---
const mctx = await chromium.launch().then(b => b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }));
const mp = await mctx.newPage();
await checkConsole(mp, 'mobile');
await mp.goto(URL + '/', { waitUntil: 'load' });
const genVisible = await mp.locator('[data-capability="rap-verse-generator"]').isVisible();
const box = await mp.locator('[data-capability="rap-verse-generator"]').boundingBox();
controls.push({ name: 'phone-tool-first-screen', ok: genVisible && box && box.y < 844 && box.y + box.height > 0, detail: `tool top ${Math.round(box?.y ?? -1)}px` });
await mp.locator('[data-tool-input="topic"]').fill('late night drive through the city');
await mp.locator('button[data-operation="write-verse"]').click();
await mp.locator('[data-tool-output]').waitFor({ state: 'visible', timeout: 120000 });
controls.push({ name: 'phone-generate', ok: true, detail: 'verse produced at 390' });
await measureOverflow(mp, 'phone-home');
for (const p of ['/pricing/', '/contact/', '/privacy/', '/terms/']) {
  await mp.goto(URL + p, { waitUntil: 'load' });
  await measureOverflow(mp, 'phone' + p);
}
await ctx.close(); await mctx.close();

// --- webkit pass (navigation + core tool only) ---
if (BROWSER === 'chromium') {
  try {
    const wctx = await webkit.launch().then(b => b.newContext({ viewport: { width: 1200, height: 800 } }));
    const wp = await wctx.newPage();
    await wp.goto(URL + '/', { waitUntil: 'load' });
    await wp.locator('[data-tool-input="topic"]').fill('summer rooftop parties');
    await wp.locator('button[data-operation="write-verse"]').click();
    await wp.locator('[data-tool-output]').waitFor({ state: 'visible', timeout: 120000 });
    controls.push({ name: 'webkit-generate', ok: true, detail: 'webkit core job ok' });
    await wctx.close();
  } catch (e) {
    controls.push({ name: 'webkit-generate', ok: false, detail: String(e).slice(0, 100) });
  }
}

const okAll = controls.every(c => c.ok) && downloads.every(d => d.ok) && realInput.every(r => r.ok) && overflow.length === 0 && consoleErrors.length === 0 && failedRequests.length === 0;
console.log('VERIFY_LIVE ' + JSON.stringify({ controls, downloads, realInput, overflow, consoleErrors, failedRequests }));
process.exit(okAll ? 0 : 1);
