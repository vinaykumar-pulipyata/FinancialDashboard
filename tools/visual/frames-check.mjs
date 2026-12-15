// Phase H: how smooth is it? For each view, the frame times while the page is scrolled, and how long a tab click takes to settle.
// node frames-check.mjs [--label NAME] [--runs 3] [--themes dark,light] [--sizes 1440x900,1024x768]   (Chromium, no GPU: relative numbers, not absolute)
import { chromium, webkit } from "playwright-core";
const ENGINE = process.argv.includes("--engine") ? process.argv[process.argv.indexOf("--engine") + 1] : "chromium";   // chromium (default) or webkit (the Safari engine)
import { mkdirSync, writeFileSync } from "node:fs";
import { loadFixtures, openApp } from "./lib/replay.mjs";
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const label = arg("label", "now"), runs = Number(arg("runs", 3)), fixtures = loadFixtures("fixtures/demo-api.json");
const sizes = arg("sizes", "1440x900,1024x768").split(",").map(s => s.split("x").map(Number));
const views = ["calendar", "transactions", "budgets", "insights", "stats", "accounts", "networth"];
const browser = await (ENGINE === "webkit" ? webkit : chromium).launch();
const out = {};
for (const theme of arg("themes", "dark,light").split(",")) for (const [width, height] of sizes) for (let run = 0; run < runs; run++) {
    const { page, context } = await openApp(browser, { theme, viewport: { width, height }, today: "2026-12-08", fixtures });
    if (process.argv.includes("--no-blur")) await page.addStyleTag({ content: "*{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}" });
    for (const view of views) {
        const settle = await page.evaluate(async v => {
            const t0 = performance.now();
            document.querySelector(`.ws-tab[data-view="${v}"]`)?.click();
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            // settled = the card has stopped turning and nothing is animating
            for (let i = 0; i < 200; i++) { if (!document.getAnimations().some(a => a.playState === "running" && a.effect?.getTiming().iterations !== Infinity)) break; await new Promise(r => setTimeout(r, 25)); }
            return Math.round(performance.now() - t0);
        }, view);
        await page.waitForTimeout(300);
        const frames = await page.evaluate(async () => {
            const times = []; let last = performance.now(), stop = false;
            const tick = t => { times.push(t - last); last = t; if (!stop) requestAnimationFrame(tick); };
            requestAnimationFrame(tick);
            const max = document.scrollingElement.scrollHeight - innerHeight;
            for (let i = 0; i < 40; i++) { scrollTo(0, max * (i % 20) / 20 * (i < 20 ? 1 : 0.9)); await new Promise(r => setTimeout(r, 16)); }
            stop = true; scrollTo(0, 0);
            return times.slice(2);
        });
        const sorted = [...frames].sort((a, b) => a - b), avg = frames.reduce((s, x) => s + x, 0) / frames.length;
        const key = `${theme} ${width}x${height} ${view}`;
        (out[key] ||= { settle: [], avg: [], p95: [], over20: [] });
        out[key].settle.push(settle); out[key].avg.push(avg); out[key].p95.push(sorted[Math.floor(sorted.length * 0.95)]); out[key].over20.push(frames.filter(x => x > 20).length);
    }
    await context.close();
}
await browser.close();
const med = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
let worstSettle = 0;
for (const [key, v] of Object.entries(out)) { worstSettle = Math.max(worstSettle, med(v.settle)); console.log(`${key.padEnd(28)} settle ${String(med(v.settle)).padStart(4)} ms   avg ${med(v.avg).toFixed(1)} ms   p95 ${med(v.p95).toFixed(1)} ms   frames over 20 ms: ${med(v.over20)}`); }
mkdirSync("out", { recursive: true }); writeFileSync(`out/frames-${label}.json`, JSON.stringify(out, null, 1));
console.log(`\nslowest tab settle (median) ${worstSettle} ms. Written to out/frames-${label}.json`);
