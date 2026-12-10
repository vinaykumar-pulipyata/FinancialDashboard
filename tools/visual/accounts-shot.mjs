// Phase E: pictures of the Accounts view (the level tiles) and of each level's page, full page, from the recorded demo data.
// node accounts-shot.mjs [--label NAME] [--themes dark,light] [--sizes 768x1024,1440x900]  -> out/accounts-<label>/<theme>/<size>/tiles.png, level-N.png
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { loadFixtures, openApp } from "./lib/replay.mjs";
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const label = arg("label", "now"), fixtures = loadFixtures(`fixtures/${arg("fixture", "demo-api")}.json`);
const sizes = arg("sizes", "768x1024,1440x900").split(",").map(s => s.split("x").map(Number));
const browser = await chromium.launch();
for (const theme of arg("themes", "dark,light").split(",")) for (const [width, height] of sizes) {
    const { page, context } = await openApp(browser, { theme, viewport: { width, height }, today: "2026-12-08", fixtures });
    const dir = `out/accounts-${label}/${theme}/${width}x${height}`; mkdirSync(dir, { recursive: true });
    await page.evaluate(() => document.querySelector('.ws-tab[data-view="accounts"]').click());
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${dir}/tiles.png`, fullPage: true });
    const count = await page.evaluate(() => document.querySelectorAll(".level-tile").length);
    for (let i = 0; i < count; i++) {
        await page.evaluate(n => document.querySelectorAll(".level-tile")[n].click(), i);
        await page.waitForTimeout(1600);
        await page.screenshot({ path: `${dir}/level-${i + 1}.png`, fullPage: true });
        await page.evaluate(() => document.querySelector("#levelBack, .level-back, [data-back]")?.click());
        await page.waitForTimeout(1200);
        if (!(await page.evaluate(() => document.querySelectorAll(".level-tile").length))) await page.evaluate(() => document.querySelector('.ws-tab[data-view="accounts"]').click()), await page.waitForTimeout(1200);
    }
    await context.close();
}
await browser.close();
