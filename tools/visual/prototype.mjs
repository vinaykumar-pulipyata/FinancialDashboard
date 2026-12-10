// Renders the first-screen look prototypes (P1-0) WITHOUT touching the application: stylesheets and a small DOM script are injected into
// the page in the browser, then screenshots and a side-by-side comparison are written to out/<label>/.
//   node prototype.mjs --source mock                       (stand-in page, no recording needed)
//   node prototype.mjs --source app --fixtures fixtures/demo-api.json   (the REAL pages with the recorded demo data)
// Options: --label NAME  --variants current,aurora,obsidian,daylight  --themes dark,light  --viewports 768x1024,1024x768,1440x900  --today 2026-12-08
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openApp, loadFixtures, MISSING } from "./lib/replay.mjs";
import { mockDocument } from "./prototypes/mock.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((p, a, i, all) => { if (a.startsWith("--")) p.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : "true"]); return p; }, []));
const source = args.source || "mock";
const label = args.label || (source === "mock" ? "p1-0-mock" : "p1-0");
const variants = (args.variants || "current,aurora,obsidian,daylight").split(",");
const themes = (args.themes || "dark,light").split(",");
const viewports = (args.viewports || "768x1024,1024x768,1440x900").split(",").map(v => { const [w, h] = v.split("x").map(Number); return { w, h, name: v }; });
const today = args.today || "2026-12-08";
const stress = args.stress === "true";   // mock only: long names and very large figures
const outDir = resolve(here, "out", label);
const proto = f => readFileSync(join(here, "prototypes", f), "utf8");
// a variant is a list of style sheets applied in order; "hybrid-r1" and "hybrid-r2" are refinements on top of the approved Hybrid (same data-proto, plus data-refine)
const VARIANTS = { "hybrid-r1": { proto: "hybrid", refine: "r1", files: ["hybrid.css", "hybrid-r1.css"] }, "hybrid-r2": { proto: "hybrid", refine: "r2", files: ["hybrid.css", "hybrid-r1.css", "hybrid-r2.css"], js: ["refine-r2.js"] } };
const spec = v => VARIANTS[v] || { proto: v, files: [v + ".css"], js: [] };
const TITLES = { current: "Current (after P0-4)", aurora: "Aurora Glass", obsidian: "Obsidian Edge", daylight: "Daylight Glass", hybrid: "Hybrid (approved)", "hybrid-r1": "R1 refinement (no trade-off)", "hybrid-r2": "R2 alternative (trade-offs)" };

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const fixtures = source === "app" ? loadFixtures(resolve(here, args.fixtures || "fixtures/demo-api.json")) : null;
const results = [];
const failures = [];

for (const theme of themes) for (const vp of viewports) for (const variant of variants) {
    const dir = join(outDir, variant, theme, vp.name);
    mkdirSync(dir, { recursive: true });
    const sp = spec(variant);
    const inject = variant === "current" ? [] : [{ css: proto("base-proto.css") + "\n" + sp.files.map(proto).join("\n") }, { js: proto("shared.js") }, ...(sp.js || []).map(f => ({ js: proto(f) }))];
    let page, context;
    if (source === "app") ({ page, context } = await openApp(browser, { theme, viewport: { width: vp.w, height: vp.h }, today, fixtures, inject: [] }));
    else {
        context = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, locale: "en-IN", timezoneId: "Asia/Kolkata", colorScheme: theme === "dark" ? "dark" : "light" });
        page = await context.newPage();
        const file = join(outDir, `mock-${theme}.html`); writeFileSync(file, mockDocument(theme));
        await page.goto("file://" + file, { waitUntil: "load" });
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(w => document.documentElement.setAttribute("data-sidebar", w < 900 ? "collapsed" : "open"), vp.w);
        if (stress) await page.evaluate(() => {
            const longs = ["Collect the annual maintenance and insurance renewal documents for the Pune apartment", "Renew the broadband plan with the new landlord's electricity board", "Pay the society maintenance, sinking fund and the clubhouse renovation levy"];
            document.querySelectorAll(".reminder-panel-reminders .ri-main").forEach((n, i) => { if (longs[i]) n.textContent = longs[i]; });
            document.querySelectorAll(".reminder-panel-bills .ri-main").forEach((n, i) => { n.textContent = i ? "💳 HDFC Bank Regalia Gold Credit Card (primary, with add-on card)" : "📦 Mobile plan for the whole family including international roaming"; });
            document.querySelectorAll(".reminder-panel-budgets .ri-main").forEach((n, i) => { if (i === 3) n.textContent = "🎯 Food › Dining out and weekend getaways with friends"; });
            document.querySelectorAll(".cal-totals-row strong:not(.cal-totals-label)").forEach((n, i) => { n.textContent = ["₹98,76,54,321.50", "₹1,23,45,678", "₹97,53,08,643.50"][i] || n.textContent; });
            document.querySelectorAll(".cal-cell .cal-amt").forEach((n, i) => { if (i === 0) n.textContent = "+₹98,76,54,321.50"; if (i === 1) n.textContent = "−₹12,34,56,789"; });
            document.querySelectorAll(".cal-chip").forEach((n, i) => { n.textContent = ["Renew the comprehensive car insurance and PUC certificate", "Call the chartered accountant about advance tax", "Pay the society maintenance and sinking fund", "Book the annual health check-up for the whole family"][i % 4] || n.textContent; });
        });
    }
    if (variant !== "current") {
        await page.evaluate(([p, r]) => { document.documentElement.setAttribute("data-proto", p); if (r) document.documentElement.setAttribute("data-refine", r); }, [sp.proto, sp.refine || ""]);
        for (const item of inject) { if (item.css) await page.addStyleTag({ content: item.css }); if (item.js) await page.evaluate(item.js); }
    }
    await page.waitForTimeout(600);
    // overflow report: text that spills out of its box, ellipsised (cut) text, and anything that makes the page wider than the window
    const overflow = await page.evaluate(() => {
        const out = { pageScrollsSideways: document.documentElement.scrollWidth > window.innerWidth + 1, spills: [], cut: [] };
        const label = e => (e.className && typeof e.className === "string" ? "." + e.className.split(" ").slice(0, 2).join(".") : e.tagName.toLowerCase()) + " \"" + (e.textContent || "").trim().slice(0, 36) + "\"";
        document.querySelectorAll("#dashboardContainer *").forEach(e => {
            const r = e.getBoundingClientRect(); if (!r.width || !r.height || e.closest(".hidden")) return;
            const cs = getComputedStyle(e);
            if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && cs.display !== "inline") {
                if (cs.textOverflow === "ellipsis" || cs.overflow === "hidden") out.cut.push(label(e)); else if (cs.overflowX === "visible" && !e.matches("svg, svg *")) out.spills.push(label(e));
            }
        });
        out.spills = [...new Set(out.spills)].slice(0, 12); out.cut = [...new Set(out.cut)].slice(0, 12);
        return out;
    });
    writeFileSync(join(dir, "overflow.json"), JSON.stringify(overflow, null, 1));
    if (variant !== "current" && (overflow.pageScrollsSideways || overflow.spills.length)) console.log(`\n  [${variant} ${theme} ${vp.name}] sideways=${overflow.pageScrollsSideways} spills=${overflow.spills.length}: ${overflow.spills.slice(0, 3).join(" | ")}`);
    // facts: what the picture really contains (so a blank or hidden workspace cannot pass as a screenshot of the Calendar)
    const facts = await page.evaluate(() => {
        const vis = e => { if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && cs.opacity !== "0"; };
        const cells = [...document.querySelectorAll("#calGrid .cal-cell:not(.blank)")];
        const inView = cells.filter(c => { const r = c.getBoundingClientRect(); return vis(c) && r.top >= 0 && r.bottom <= innerHeight; });
        const dock = document.getElementById("remindersBar");
        return { dashboardHidden: document.getElementById("dashboardContainer").classList.contains("hidden"), calendarTabActiveAndVisible: vis(document.querySelector('.ws-tab.active[data-view="calendar"]')),
            calendarViewVisible: vis(document.getElementById("calendarView")), calendarDays: cells.length, calendarDaysFullyInFirstScreen: inView.length,
            monthLabel: (document.getElementById("calMonthLabel") || {}).textContent || "", bandInFirstScreen: (() => { const b = document.querySelector(".proto-band"); if (!b) return null; const r = b.getBoundingClientRect(); return r.bottom <= innerHeight; })(),
            dockTop: dock ? Math.round(dock.getBoundingClientRect().top) : null, dockHeight: dock ? Math.round(dock.getBoundingClientRect().height) : null,
            dockEmojiLeft: dock ? (dock.innerText.match(/\p{Extended_Pictographic}/gu) || []).length : null, openDialogs: document.querySelectorAll(".modal-overlay:not(.hidden)").length,
            pageHeight: document.documentElement.scrollHeight,
            firstCalendarRowFullyVisible: (() => { const row = cells.filter(c => { const n = Number((c.querySelector(".cal-num") || {}).textContent); return n >= 1 && n <= 6; }); return row.length === 6 && row.every(c => { const r = c.getBoundingClientRect(); return vis(c) && r.top >= 0 && r.bottom <= innerHeight; }); })(),
            backupBarVisible: vis(document.getElementById("backupBanner")), backupBarText: ((document.getElementById("backupBanner") || {}).textContent || "").trim().slice(0, 60),
            categories: ["bills", "reminders", "recurring", "budgets"].map(k => { const p = document.querySelector(".reminder-panel-" + k); if (!p) return { k, present: false };
                const items = [...p.querySelectorAll(".reminder-item")], shown = items.filter(i => { const r = i.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(i).display !== "none"; });
                const moves = [...p.querySelectorAll(".reminder-move")]; return { k, present: true, visible: vis(p), badge: Number(((p.querySelector(".reminder-count") || {}).textContent) || NaN), items: items.length, itemsShown: shown.length,
                    ticks: p.querySelectorAll(".reminder-check").length, moveButtons: moves.length, moveButtonsVisible: moves.filter(vis).length, moveMinSize: moves.length ? Math.round(Math.min(...moves.map(m => Math.min(m.getBoundingClientRect().width, m.getBoundingClientRect().height)))) : null }; }),
            smallestDockFontPx: Math.min(...[...document.querySelectorAll("#remindersBar .ri-main, #remindersBar .ri-detail, #remindersBar .ri-when, #remindersBar .reminder-head")].filter(vis).map(e => parseFloat(getComputedStyle(e).fontSize))) };
    });
    writeFileSync(join(dir, "facts.json"), JSON.stringify(facts, null, 1));
    const problems = [];
    if (facts.dashboardHidden) problems.push("dashboard container hidden"); if (!facts.calendarTabActiveAndVisible) problems.push("Calendar tab not visible");
    if (!facts.calendarViewVisible) problems.push("Calendar view not visible"); if (facts.calendarDays < 28) problems.push("fewer than 28 day cells"); if (facts.openDialogs) problems.push("a dialog is open");
    if (problems.length) { failures.push(`${variant} ${theme} ${vp.name}: ${problems.join(", ")}`); console.log(`\n  NOT A VALID CALENDAR PICTURE [${variant} ${theme} ${vp.name}]: ${problems.join(", ")}`); }
    results.push({ variant, theme, vp: vp.name, facts });
    const shot = async (name, full) => { await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: join(dir, name), fullPage: full, animations: "disabled", caret: "hide" }); };
    await shot("first-screen.png", false);
    await shot("full.png", true);
    await context.close();
    process.stdout.write(".");
}

// comparison pages: one picture per (theme, viewport) with the variants side by side, and an index to flip through them
const sheets = [];
const sheetPage = await (await browser.newContext({ viewport: { width: 2200, height: 300 } })).newPage();
for (const theme of themes) for (const vp of viewports) {
    const cols = variants.map(v => `<figure><figcaption>${TITLES[v] || v}</figcaption><img src="file://${join(outDir, v, theme, vp.name, "first-screen.png")}"></figure>`).join("");
    const html = `<!doctype html><meta charset=utf-8><style>body{margin:0;padding:20px;background:#222;font:600 20px system-ui;color:#eee}.row{display:flex;gap:16px;align-items:flex-start}figure{margin:0;flex:1 1 0;min-width:0}img{width:100%;display:block;border-radius:6px}figcaption{margin:0 0 8px}h1{font-size:18px;margin:0 0 14px;font-weight:600}</style><h1>${theme} · ${vp.name} · first screen</h1><div class=row>${cols}</div>`;
    const file = join(outDir, `sheet-${theme}-${vp.name}.html`); writeFileSync(file, html);
    await sheetPage.goto("file://" + file); await sheetPage.waitForLoadState("load"); await sheetPage.waitForTimeout(300);
    await sheetPage.screenshot({ path: join(outDir, `sheet-${theme}-${vp.name}.png`), fullPage: true });
    sheets.push({ theme, vp: vp.name });
}
const index = `<!doctype html><meta charset=utf-8><title>P1-0 first-screen prototypes</title><style>body{margin:0;background:#1b1b1b;color:#eee;font:15px system-ui}header{padding:14px 20px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;position:sticky;top:0;background:#111;z-index:2}button{font:inherit;padding:6px 12px;border-radius:8px;border:1px solid #555;background:#222;color:#eee;cursor:pointer}button.on{background:#0b7285;border-color:#4dd8ee}img{width:100%;display:block}small{color:#999}</style>
<header><b>P1-0 first-screen prototypes (${source})</b><span id=t></span><span id=v></span><small>Left to right: ${variants.map(v => TITLES[v] || v).join(" | ")}</small></header><div id=out></div>
<script>const S=${JSON.stringify(sheets)};let th="${themes[0]}",vp="${viewports[viewports.length - 1].name}";
const mk=(el,list,cur,set)=>{el.innerHTML="";list.forEach(x=>{const b=document.createElement("button");b.textContent=x;b.className=x===cur?"on":"";b.onclick=()=>{set(x);draw()};el.append(b)})};
function draw(){mk(document.getElementById("t"),${JSON.stringify(themes)},th,x=>th=x);mk(document.getElementById("v"),${JSON.stringify(viewports.map(v => v.name))},vp,x=>vp=x);document.getElementById("out").innerHTML='<img src="sheet-'+th+'-'+vp+'.png">'}draw();</script>`;
writeFileSync(join(outDir, "index.html"), index);
if (MISSING.size) console.log("\nThe page asked for these /api answers that were not recorded:\n  " + [...MISSING].join("\n  "));
writeFileSync(join(outDir, "facts.json"), JSON.stringify(results, null, 1));
await browser.close();
console.log(`\n${results.length} first-screen pictures + ${sheets.length} comparison sheets in ${outDir}\nOpen ${join(outDir, "index.html")}`);
if (failures.length) { console.error("\nINVALID PICTURES:\n  " + failures.join("\n  ")); process.exit(1); }
