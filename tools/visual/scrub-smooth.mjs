// Phase M: is entering the past smooth? Records a picture of the Accounts tiles at 0, 50, 100, 200 and 400 ms after the handle moves one month back, the size of
// the slider before and while the timeline shows on hover, and every tile's size before and after (nothing may jump).  node scrub-smooth.mjs [--theme dark]
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { loadFixtures, openApp } from "./lib/replay.mjs";
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const theme = arg("theme", "dark"), fixtures = loadFixtures("fixtures/demo-api.json");
const browser = await chromium.launch();
const { page, context } = await openApp(browser, { theme, viewport: { width: 1440, height: 900 }, today: "2026-12-08", fixtures });
mkdirSync("out/smooth", { recursive: true });
await page.evaluate(() => document.querySelector('.ws-tab[data-view="accounts"]').click()); await page.waitForTimeout(1600);
const boxes = () => page.evaluate(() => [...document.querySelectorAll(".level-tile")].map(t => { const r = t.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
const before = await boxes();
const track = await page.evaluate(() => { const r = document.querySelector("#accountsScrub .scrub-track").getBoundingClientRect(); return { x: r.x, y: r.y, w: Math.round(r.width), h: Math.round(r.height) }; });
await page.mouse.move(track.x + track.w * 0.4, track.y + track.h / 2); await page.waitForTimeout(400);
const hovered = await page.evaluate(() => { const r = document.querySelector("#accountsScrub .scrub-track").getBoundingClientRect(); const t = document.querySelector("#accountsScrub .scrub-timeline"); return { w: Math.round(r.width), h: Math.round(r.height), shown: getComputedStyle(t).opacity, bubble: document.querySelector("#accountsScrub .scrub-bubble").textContent }; });
console.log("slider before hover", track.w, "x", track.h, "| while the timeline shows", hovered.w, "x", hovered.h, "| timeline opacity", hovered.shown, "| bubble", hovered.bubble);
await page.screenshot({ path: "out/smooth/hover.png", clip: { x: 260, y: 540, width: 1150, height: 260 } });
await page.mouse.move(10, 10);
// one month back: sample the first total and its pill while it glides
await page.evaluate(() => { const r = document.getElementById("accountsScrubRange"); r.value = String(Number(r.max) - 1); r.dispatchEvent(new Event("input", { bubbles: true })); window.__t0 = performance.now(); });
const samples = [];
for (const wait of [0, 50, 50, 100, 200]) {
    await page.waitForTimeout(wait);
    samples.push(await page.evaluate(() => ({ t: Math.round(performance.now() - window.__t0), total: document.querySelector(".level-tile .lt-total").textContent, trend: getComputedStyle(document.querySelector(".level-tile .lt-pill.trend")).opacity, past: getComputedStyle(document.querySelector(".level-tile .lt-pill.past")).opacity })));
    await page.screenshot({ path: `out/smooth/step-${samples.length}.png`, clip: { x: 260, y: 600, width: 1150, height: 260 } });
}
console.log(samples.map(s => `${String(s.t).padStart(4)} ms  ${s.total.padEnd(14)} trend ${(+s.trend).toFixed(2)}  today-pill ${(+s.past).toFixed(2)}`).join("\n"));
const after = await boxes();
console.log("tile sizes unchanged:", JSON.stringify(before) === JSON.stringify(after));
await context.close(); await browser.close();
