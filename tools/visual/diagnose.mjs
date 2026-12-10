// Debugging aid: loads the real dashboard from disk + the recording and reports WHY something is not visible (no waiting, no assumptions).
//   node diagnose.mjs [--viewport 1440x900] [--theme dark] [--fixtures fixtures/demo-api.json]
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { routeApp, loadFixtures, ORIGIN } from "./lib/replay.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((p, a, i, all) => { if (a.startsWith("--")) p.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : "true"]); return p; }, []));
const [w, h] = (args.viewport || "1440x900").split("x").map(Number);
const theme = args.theme || "dark";
const fixtures = loadFixtures(resolve(here, args.fixtures || "fixtures/demo-api.json"));
const out = join(here, "out", "diagnose"); mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: w, height: h }, locale: "en-IN", timezoneId: "Asia/Kolkata", colorScheme: theme === "dark" ? "dark" : "light" });
await context.addInitScript(t => { try { localStorage.setItem("theme", t); sessionStorage.setItem("screenUnlocked", "1"); } catch (e) { /* blocked */ } }, theme);
await routeApp(context, fixtures);
const page = await context.newPage();
const log = [];
page.on("console", m => { if (["error", "warning"].includes(m.type())) log.push(m.type() + ": " + m.text().slice(0, 200)); });
page.on("response", r => { if (r.status() >= 400) log.push(`HTTP ${r.status()} ${new URL(r.url()).pathname}${new URL(r.url()).search}`); });
page.on("pageerror", e => log.push("pageerror: " + String(e.message).slice(0, 200)));
await page.clock.install({ time: new Date("2026-12-08T12:00:00+05:30") });
await page.goto(ORIGIN + "/", { waitUntil: "load" });
await page.waitForFunction(() => window.dashboardStarted === true, null, { timeout: 30000 });
await page.waitForTimeout(3000);
const report = await page.evaluate(() => {
    const chain = e => { const rows = []; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); const r = n.getBoundingClientRect();
        rows.push({ el: n.tagName.toLowerCase() + (n.id ? "#" + n.id : "") + (n.className && typeof n.className === "string" ? "." + n.className.trim().split(/\s+/).join(".") : ""), display: cs.display, visibility: cs.visibility, opacity: cs.opacity, rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }); } return rows; };
    const tab = document.querySelector(".ws-tab.active");
    const hiddenAncestors = tab ? chain(tab).filter(r => r.display === "none" || r.visibility === "hidden" || r.opacity === "0") : null;
    const modals = [...document.querySelectorAll(".modal-overlay:not(.hidden)")].map(m => ({ id: m.id, className: m.className, text: m.innerText.replace(/\s+/g, " ").slice(0, 160) }));
    return { viewport: [innerWidth, innerHeight], sidebar: document.documentElement.dataset.sidebar, theme: document.documentElement.dataset.theme,
        dashboardContainerClass: document.getElementById("dashboardContainer")?.className, tabFound: !!tab, tabRect: tab ? (r => [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)])(tab.getBoundingClientRect()) : null,
        firstHiddenAncestors: hiddenAncestors ? hiddenAncestors.slice(0, 3) : null, openDialogs: modals, calCells: document.querySelectorAll(".cal-cell").length,
        sessionUnlocked: sessionStorage.getItem("screenUnlocked"), bodyText: document.body.innerText.replace(/\s+/g, " ").slice(0, 200) };
});
await page.screenshot({ path: join(out, `diagnose-${theme}-${w}x${h}.png`), fullPage: false });
writeFileSync(join(out, `diagnose-${theme}-${w}x${h}.json`), JSON.stringify({ report, log }, null, 1));
console.log(JSON.stringify(report, null, 1));
console.log("console problems:", log.length ? log.slice(0, 6) : "none");
await browser.close();
