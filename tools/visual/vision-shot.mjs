// Phase H: Stats, Budgets and Net worth as people with colour-vision differences see them (Chromium's vision-deficiency emulation).
// node vision-shot.mjs [--theme dark] [--size 1440x900]  -> out/vision/<deficiency>/<view>.png
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { loadFixtures, openApp } from "./lib/replay.mjs";
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const [width, height] = arg("size", "1440x900").split("x").map(Number), theme = arg("theme", "dark");
const fixtures = loadFixtures("fixtures/demo-api.json");
const browser = await chromium.launch();
const { page, context } = await openApp(browser, { theme, viewport: { width, height }, today: "2026-12-08", fixtures });
const cdp = await context.newCDPSession(page);
for (const kind of ["deuteranopia", "protanopia", "tritanopia", "achromatopsia"]) {
    await cdp.send("Emulation.setEmulatedVisionDeficiency", { type: kind });
    const dir = `out/vision/${kind}`; mkdirSync(dir, { recursive: true });
    for (const view of ["stats", "budgets", "accounts"]) {
        await page.evaluate(v => document.querySelector(`.ws-tab[data-view="${v}"]`)?.click(), view);
        await page.waitForTimeout(1800);
        await page.screenshot({ path: `${dir}/${view}.png`, fullPage: true });
    }
}
await browser.close();
