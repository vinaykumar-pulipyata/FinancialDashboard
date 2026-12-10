// Phase C: is the first week of the Calendar on the first screen? Prints, per theme and size, where the Calendar's first row of days ends
// (it must be <= the window height), with the Coming up strip closed (as it starts) and, under 1280 px, opened.  node first-screen-check.mjs [--shots]
import { chromium, webkit } from "playwright-core";
const ENGINE = process.argv.includes("--engine") ? process.argv[process.argv.indexOf("--engine") + 1] : "chromium";   // chromium (default) or webkit (the Safari engine)
import { mkdirSync } from "node:fs";
import { loadFixtures, openApp } from "./lib/replay.mjs";
const shots = process.argv.includes("--shots");
const sizes = [[768, 1024], [1024, 768], [1280, 800], [1440, 900]];
const fixtures = loadFixtures("fixtures/demo-api.json");
const browser = await (ENGINE === "webkit" ? webkit : chromium).launch();
let bad = 0;
for (const theme of ["dark", "light", "color"]) for (const [width, height] of sizes) {
    const { page, context } = await openApp(browser, { theme, viewport: { width, height }, today: "2026-12-08", fixtures });
    const where = () => page.evaluate(() => {
        const cells = [...document.querySelectorAll("#calGrid .cal-cell:not(.blank)")].slice(0, 7);
        const rowBottom = Math.max(...cells.map(c => c.getBoundingClientRect().bottom));
        const bar = document.getElementById("remindersBar"), strip = document.getElementById("dockStrip");
        return { rowBottom: Math.round(rowBottom), barShown: bar.checkVisibility(), stripShown: strip.checkVisibility(), sideways: document.scrollingElement.scrollWidth - innerWidth };
    });
    const closed = await where();
    const line = (name, w) => `${theme.padEnd(5)} ${width}x${height} ${name.padEnd(7)} first week ends at ${String(w.rowBottom).padStart(4)} ${w.rowBottom <= height ? "on the first screen" : "BELOW the fold"}; strip ${w.stripShown ? "yes" : "no"}, panels ${w.barShown ? "yes" : "no"}${w.sideways > 0 ? `, sideways ${w.sideways}px` : ""}`;
    console.log(line("closed", closed));
    if (closed.rowBottom > height) bad++;
    if (shots) { const dir = "out/first-screen"; mkdirSync(dir, { recursive: true }); await page.screenshot({ path: `${dir}/${theme}-${width}x${height}-closed.png` }); }
    if (closed.stripShown) {
        await page.click("#dockStrip"); await page.waitForTimeout(500);
        console.log(line("open", await where()));
        if (shots) await page.screenshot({ path: `out/first-screen/${theme}-${width}x${height}-open.png` });
    }
    await context.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
