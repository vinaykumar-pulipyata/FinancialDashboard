// Phase B check: does any amount wrap onto two lines, get clipped, or push the page sideways? Runs the real pages from disk with a recorded
// answer set (no server, no port):  node typography-check.mjs [--label NAME] [--fixture demo|worst-case] [--viewports 768x1024,1024x768,1440x900]
// Writes out/typography-<label>.json and prints the offenders. Exit code 1 when there are any.
import { chromium, webkit } from "playwright-core";
const ENGINE = process.argv.includes("--engine") ? process.argv[process.argv.indexOf("--engine") + 1] : "chromium";   // chromium (default) or webkit (the Safari engine)
import { mkdirSync, writeFileSync } from "node:fs";
const shots = process.argv.includes("--shots");   // also save a picture of every checked state in out/shots-<label>/
import { loadFixtures, openApp, MISSING } from "./lib/replay.mjs";

const arg = (name, fallback) => { const i = process.argv.indexOf("--" + name); return i > 0 ? process.argv[i + 1] : fallback; };
const label = arg("label", "now");
const fixtureNames = arg("fixture", "demo,worst-case").split(",");
const sizes = arg("viewports", "768x1024,1024x768,1440x900").split(",").map(s => { const [width, height] = s.split("x").map(Number); return { width, height }; });
const themes = ["dark", "light", "color"];
const views = ["calendar", "transactions", "budgets", "insights", "stats", "accounts", "level", "networth", "notes", "reminders", "categories"];


function measure() {
    const AMOUNT = /^[−-]?\s*(₹|\$|€|£|₫)?\s*[\d,]+(\.\d+)?(\s*(Cr|L|K))?$/;
    const out = { sideways: document.scrollingElement.scrollWidth - window.innerWidth, wrapped: [], clipped: [] };
    const seen = new Set();
    for (const el of document.querySelectorAll("body *")) {
        if (el.children.length > 1 || el.closest(".hidden, [hidden], [inert], .icon-sprite, svg")) continue;
        const text = (el.textContent || "").trim();
        if (!text || text.length > 24 || !/\d/.test(text) || !AMOUNT.test(text) || !/[₹$€£₫]|\./.test(text) && text.length < 4) continue;
        const box = el.getBoundingClientRect();
        if (box.width === 0 || box.height === 0 || !el.checkVisibility({ checkVisibilityCSS: true, opacityProperty: true })) continue;
        const style = getComputedStyle(el);
        if (style.visibility === "hidden" || style.display === "none") continue;
        const line = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.25;
        const name = (el.className && String(el.className.baseVal ?? el.className).trim().split(/\s+/).slice(0, 2).join(".")) || el.tagName.toLowerCase();
        const key = name + "|" + text;
        if (seen.has(key)) continue;
        seen.add(key);
        // the height of the TEXT itself (a table cell is as tall as its row, which a long name beside it can make two lines high)
        const range = document.createRange(); range.selectNodeContents(el);
        const textHeight = range.getBoundingClientRect().height;
        if (el.getClientRects().length > 1 || textHeight > line * 1.6) out.wrapped.push(`${name}: ${text}`);
        if (el.scrollWidth > el.clientWidth + 1 && style.overflow !== "visible") out.clipped.push(`${name}: ${text}`);
    }
    return out;
}

const browser = await (ENGINE === "webkit" ? webkit : chromium).launch();
const result = {};
let bad = 0;
for (const fixtureName of fixtureNames) {
    const fixtures = loadFixtures(`fixtures/${fixtureName === "demo" ? "demo-api" : fixtureName === "worst-case" ? "worst-case-api" : fixtureName}.json`);
    for (const theme of themes) for (const size of sizes) {
        const { page, context } = await openApp(browser, { theme, viewport: size, today: "2026-12-08", fixtures });
        for (const view of views) {
            if (view === "level") { await page.evaluate(() => document.querySelector('.ws-tab[data-view="accounts"]')?.click()); await page.waitForTimeout(1200); await page.evaluate(() => document.querySelector(".level-tile")?.click()); }
            else await page.evaluate(v => document.querySelector(`.ws-tab[data-view="${v}"], .menu-view[data-view="${v}"]`)?.click(), view);
            await page.waitForTimeout(1200);
            if (view === "networth") await page.evaluate(() => document.getElementById("nwEye")?.click()).catch(() => {});
            const m = await page.evaluate(measure);
            if (shots) { const dir = `out/shots-${label}/${fixtureName}/${theme}/${size.width}x${size.height}`; mkdirSync(dir, { recursive: true }); await page.screenshot({ path: `${dir}/${view}.png` }); }
            const key = `${fixtureName} ${theme} ${size.width}x${size.height} ${view}`;
            result[key] = m;
            const problems = m.wrapped.length + m.clipped.length + (m.sideways > 0 ? 1 : 0);
            if (problems) { bad += problems; console.log(`${key}: ${m.sideways > 0 ? `sideways ${m.sideways}px; ` : ""}${m.wrapped.length} wrapped, ${m.clipped.length} clipped`); for (const w of m.wrapped.slice(0, 6)) console.log("    wrapped  " + w); for (const c of m.clipped.slice(0, 6)) console.log("    clipped  " + c); }
        }
        await context.close();
    }
}
await browser.close();
mkdirSync("out", { recursive: true });
writeFileSync(`out/typography-${label}.json`, JSON.stringify(result, null, 1));
console.log(`\n${Object.keys(result).length} page states checked, ${bad} problem(s). Written to out/typography-${label}.json. Missing recorded calls: ${MISSING.size}`);
process.exit(bad ? 1 : 0);
