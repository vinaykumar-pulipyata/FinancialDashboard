// Full-page pictures of chosen views from the recorded data.  node view-shot.mjs --label NAME [--views transactions,stats,budgets,insights] [--themes dark,light] [--sizes 768x1024,1440x900] [--fixture demo-api]
// -> out/views-<label>/<theme>/<size>/<view>.png
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { loadFixtures, openApp } from "./lib/replay.mjs";
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const label = arg("label", "now"), fixtures = loadFixtures(`fixtures/${arg("fixture", "demo-api")}.json`);
const sizes = arg("sizes", "768x1024,1440x900").split(",").map(s => s.split("x").map(Number));
const views = arg("views", "transactions,stats,budgets,insights").split(",");
const browser = await chromium.launch();
for (const theme of arg("themes", "dark,light").split(",")) for (const [width, height] of sizes) {
    const { page, context } = await openApp(browser, { theme, viewport: { width, height }, today: "2026-12-08", fixtures });
    const dir = `out/views-${label}/${theme}/${width}x${height}`; mkdirSync(dir, { recursive: true });
    for (const view of views) {
        await page.evaluate(v => document.querySelector(`.ws-tab[data-view="${v}"], .menu-view[data-view="${v}"]`)?.click(), view);
        await page.waitForTimeout(2200);
        await page.screenshot({ path: `${dir}/${view}.png`, fullPage: !process.argv.includes("--viewport") });
    }
    await context.close();
}
await browser.close();
