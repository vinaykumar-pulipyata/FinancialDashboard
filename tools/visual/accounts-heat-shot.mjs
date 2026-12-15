// The Calendar's Accounts heatmap in each theme.  node accounts-heat-shot.mjs [--fixture demo-api]  -> out/accounts-heat/<theme>-<size>.png
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { loadFixtures, openApp } from "./lib/replay.mjs";
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const fixtures = loadFixtures(`fixtures/${arg("fixture", "demo-api")}.json`);
mkdirSync("out/accounts-heat", { recursive: true });
const browser = await chromium.launch();
for (const theme of ["dark", "light", "color"]) for (const [width, height] of [[1440, 900], [768, 1024]]) {
    const { page, context } = await openApp(browser, { theme, viewport: { width, height }, today: "2026-12-08", fixtures });
    await page.evaluate(() => document.getElementById("calModeAccounts").click());
    await page.waitForTimeout(1500);
    await page.locator("#wsCard").screenshot({ path: `out/accounts-heat/${theme}-${width}.png` });
    await context.close();
}
await browser.close();
