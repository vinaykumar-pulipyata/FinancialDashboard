// Phase C: layout shift while the dashboard loads (the Layout Instability API, on the real pages with the recorded data, no server).
// node shift-check.mjs [--runs 3]   Prints the shift score per theme and size and the elements that moved most; exit 1 above 0.01.
import { chromium, webkit } from "playwright-core";
const ENGINE = process.argv.includes("--engine") ? process.argv[process.argv.indexOf("--engine") + 1] : "chromium";   // chromium (default) or webkit (the Safari engine)
import { loadFixtures, routeApp, ORIGIN } from "./lib/replay.mjs";
const runs = Number(process.argv[process.argv.indexOf("--runs") + 1]) || 3;
const sizes = [[768, 1024], [1024, 768], [1280, 800], [1440, 900]];
const fixtures = loadFixtures("fixtures/demo-api.json");
const browser = await (ENGINE === "webkit" ? webkit : chromium).launch();
let worst = 0;
for (const theme of ["dark", "light", "color"]) for (const [width, height] of sizes) {
    const scores = [], movers = new Map();
    for (let i = 0; i < runs; i++) {
        const context = await browser.newContext({ viewport: { width, height }, locale: "en-IN", timezoneId: "Asia/Kolkata", colorScheme: theme === "dark" ? "dark" : "light" });
        await context.addInitScript(t => {
            try { localStorage.setItem("theme", t); sessionStorage.setItem("screenUnlocked", "1"); } catch (e) { /* blocked */ }
            window.__shift = { score: 0, sources: [] };
            new PerformanceObserver(list => { for (const e of list.getEntries()) if (!e.hadRecentInput) { window.__shift.score += e.value;
                for (const s of e.sources || []) window.__shift.sources.push((s.node && (s.node.id || s.node.className || s.node.nodeName)) + ":" + e.value.toFixed(4)); } }).observe({ type: "layout-shift", buffered: true });
        }, theme);
        await routeApp(context, fixtures);
        const page = await context.newPage();
        await page.goto(ORIGIN + "/", { waitUntil: "load" });
        await page.waitForFunction(() => window.dashboardStarted === true, null, { timeout: 30000 });
        await page.waitForSelector(".cal-cell", { state: "visible", timeout: 30000 });
        await page.waitForLoadState("networkidle").catch(() => {});
        await page.waitForTimeout(2500);
        const r = await page.evaluate(() => window.__shift);
        scores.push(r.score);
        for (const s of r.sources) movers.set(String(s).split(":")[0], (movers.get(String(s).split(":")[0]) || 0) + Number(String(s).split(":")[1]));
        await context.close();
    }
    const max = Math.max(...scores); worst = Math.max(worst, max);
    const top = [...movers.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, v]) => `${n} ${v.toFixed(3)}`).join(", ");
    console.log(`${theme.padEnd(5)} ${width}x${height}: shift ${scores.map(s => s.toFixed(4)).join(" / ")}${max > 0.0005 ? "   moved: " + top : ""}`);
}
await browser.close();
console.log(`\nworst ${worst.toFixed(4)} (good is under 0.1; this project holds 0.01)`);
process.exit(worst > 0.01 ? 1 : 0);
