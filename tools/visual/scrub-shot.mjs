// Phase M: the time scrubber at work. Opens Net worth (amounts shown), moves the slider back 6 months and 2 years, and does the same on Accounts.
// node scrub-shot.mjs [--themes dark,light] [--size 1440x900] -> out/scrub/<theme>/<name>.png, and prints the figures it saw.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { loadFixtures, openApp } from "./lib/replay.mjs";
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const [width, height] = arg("size", "1440x900").split("x").map(Number), fixtures = loadFixtures("fixtures/demo-api.json");
const browser = await chromium.launch();
for (const theme of arg("themes", "dark,light").split(",")) {
    const { page, context } = await openApp(browser, { theme, viewport: { width, height }, today: "2026-12-08", fixtures });
    const dir = `out/scrub/${theme}`; mkdirSync(dir, { recursive: true });
    const move = async (id, back) => page.evaluate(([id, back]) => { const r = document.getElementById(id + "Range"); r.value = String(Number(r.max) - back); r.dispatchEvent(new Event("input", { bubbles: true })); return document.querySelector(`#${id} .scrub-when`).textContent; }, [id, back]);
    await page.evaluate(() => document.querySelector('.ws-tab[data-view="networth"]').click()); await page.waitForTimeout(1500);
    await page.evaluate(() => document.getElementById("nwEye").click()); await page.waitForTimeout(900);
    const figures = () => page.evaluate(() => ({ total: document.querySelector(".js-nw-total")?.textContent, assets: document.querySelector(".js-nw-assets")?.textContent, debt: document.querySelector(".js-nw-debt")?.textContent, receivables: document.querySelector(".js-nw-receivables")?.textContent }));
    console.log(theme, "today      ", JSON.stringify(await figures()));
    for (const back of [6, 24]) { const label = await move("nwScrub", back); await page.waitForTimeout(700); console.log(theme, `${back} months back`, label, JSON.stringify(await figures())); await page.screenshot({ path: `${dir}/networth-back${back}.png` }); }
    await move("nwScrub", 0);
    await page.evaluate(() => document.querySelector('.ws-tab[data-view="accounts"]').click()); await page.waitForTimeout(1500);
    for (const back of [6, 24]) { await move("accountsScrub", back); await page.waitForTimeout(700); await page.screenshot({ path: `${dir}/accounts-back${back}.png` }); }
    await context.close();
}
await browser.close();
