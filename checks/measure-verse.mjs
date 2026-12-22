// Measures the deployed tool's real output: 16 bars, a hook, non-empty lines,
// and clean mode keeps explicit language out. One MEASURE line per check.
import { chromium } from "playwright";

const URL = process.env.SHIPSITE_URL || "http://localhost:4173";
const cases = [
  { style: "boom-bap", mood: "hungry", clean: "on", topic: "late nights in the studio chasing a deal" },
  { style: "trap", mood: "confident", clean: "on", topic: "coming from nothing and building it up" },
  { style: "drill", mood: "dark", clean: "off", topic: "street stories that stay honest" },
];
let allOk = true;
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setViewportSize({ width: 1280, height: 900 });

for (const c of cases) {
  await page.goto(URL + "/", { waitUntil: "networkidle" });
  await page.fill("#topic", c.topic);
  await page.selectOption("#style", c.style);
  await page.selectOption("#mood", c.mood);
  if (c.clean === "on") await page.locator("#clean").check(); else await page.locator("#clean").uncheck();
  await page.locator("#go").click();
  await page.waitForSelector('[data-tool-output][data-state="result-ready"]', { timeout: 20000 });
  const box = page.locator('[data-tool-output][data-state="result-ready"]').first();
  const text = (await box.locator(".sheet-section").allTextContents()).join("\n");
  const barCount = await box.locator("ol.bars > li").count();
  const hook = /hook|chorus/i.test(text);
  const explicit = /\b(fuck|shit|bitch|nigg)/i.test(text);
  const barOk = barCount >= 16;
  const name = `${c.style}/${c.mood}/clean=${c.clean}`;
  const ok1 = barOk;
  console.log(`MEASURE {"name":"bars ${name}","ok":${ok1},"value":${barCount},"unit":"bars","detail":"needs >= 16"}`);
  const ok2 = hook;
  console.log(`MEASURE {"name":"hook ${name}","ok":${ok2},"value":"${hook}","detail":"hook section present"}`);
  const ok3 = c.clean === "on" ? !explicit : true;
  console.log(`MEASURE {"name":"clean language ${name}","ok":${ok3},"value":"${explicit}","detail":"clean=on must filter explicit words"}`);
  const ok4 = text.trim().length > 200;
  console.log(`MEASURE {"name":"substance ${name}","ok":${ok4},"value":${text.trim().length},"unit":"chars","detail":"> 200 chars of verse"}`);
  if (!ok1 || !ok2 || !ok3 || !ok4) allOk = false;
}
await browser.close();
process.exit(allOk ? 0 : 1);
