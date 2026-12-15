// Phase D: pictures of the Net worth view (figures shown and hidden, graph face and allocation face), full page, from the recorded demo data.
// node networth-shot.mjs [--label NAME] [--fixture demo-api]   -> out/networth-<label>/<theme>/<size>/<state>.png
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { loadFixtures, openApp } from "./lib/replay.mjs";
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const label = arg("label", "now"), fixtures = loadFixtures(`fixtures/${arg("fixture", "demo-api")}.json`);
const sizes = [[768, 1024], [1024, 768], [1440, 900]];
const browser = await chromium.launch();
for (const theme of arg("themes", "dark,light").split(",")) for (const [width, height] of sizes) {
    const { page, context } = await openApp(browser, { theme, viewport: { width, height }, today: "2026-12-08", fixtures });
    await page.evaluate(() => document.querySelector('.ws-tab[data-view="networth"]').click());
    await page.waitForTimeout(1500);
    const dir = `out/networth-${label}/${theme}/${width}x${height}`; mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: `${dir}/hidden.png`, fullPage: true });
    await page.evaluate(() => document.getElementById("nwEye")?.click()); await page.waitForTimeout(1800);
    await page.screenshot({ path: `${dir}/shown.png`, fullPage: true });
    const flip = await page.evaluate(() => { const b = [...document.querySelectorAll("#nwFlip ~ *, .nw-face-chip, [data-face]")]; return b.length; });
    await context.close();
}
await browser.close();
