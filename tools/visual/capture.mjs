// Takes the baseline (or "after") screenshots of the running dashboard: every view x theme x viewport, plus the first screen after load.
// Dev-only. Reads the app, changes nothing in it. The password comes from FINANCE_PASSWORD and is never printed or saved.
//
//   FINANCE_PASSWORD='...' node capture.mjs --label before --today 2026-12-08
//
// Options: --base URL (http://localhost:8080)  --out DIR (out)  --themes light,dark,color  --viewports 768x1024,1024x768,1440x900
//          --keep-motion (do not stop CSS animations/transitions while taking the pictures)  --force (replace an existing capture of the same label)  --views calendar,transactions,...  --path / (the page, after --base)  --dpr 1  --engine chromium|webkit  --today YYYY-MM-DD (freezes "today" in the page)
import { chromium, webkit } from "playwright-core";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync, statSync, existsSync, chmodSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";
import { execSync } from "node:child_process";
import { routeApp, loadFixtures, ORIGIN } from "./lib/replay.mjs";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const staticDir = resolve(here, "../../src/main/resources/static");

const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, a, i, all) => {
    if (a.startsWith("--")) pairs.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : "true"]);
    return pairs;
}, []));
const label = args.label;
if (!label || !/^[\w.-]+$/.test(label)) { console.error("Give --label NAME (letters, digits, . _ -)."); process.exit(2); }
// --replay FILE: no server and no password: the real pages come from src/main/resources/static and the /api answers from the recording (lib/replay.mjs)
const replay = args.replay ? loadFixtures(resolve(here, args.replay)) : null;
const password = process.env.FINANCE_PASSWORD || (replay ? "unused" : "");
if (!password) { console.error("Set FINANCE_PASSWORD in the environment (it is not accepted as an argument)."); process.exit(2); }

const base = replay ? ORIGIN : (args.base || "http://localhost:8080").replace(/\/$/, "");
const outDir = resolve(here, args.out || "out", label);
const themes = (args.themes || "light,dark,color").split(",");
const viewports = (args.viewports || "768x1024,1024x768,1440x900").split(",").map(v => { const [w, h] = v.split("x").map(Number); return { w, h, name: v }; });
const dpr = Number(args.dpr || 1);
const engine = args.engine === "webkit" ? webkit : chromium;
const today = args.today;   // YYYY-MM-DD
// The tab views are the buttons of the view card; the last three are in the side menu (clicked through the page, visible or not).
const ALL_VIEWS = ["calendar", "transactions", "budgets", "insights", "stats", "accounts", "networth", "reminders", "notes", "categories"];
const views = (args.views || ALL_VIEWS.join(",")).split(",");
const SETTLE_MS = 1000;   // counting figures take 600 ms; the card turns in 650 ms

// Waits until the page height has stayed the same for three checks 200 ms apart (late content such as the yellow backup bar changes it).
async function stableLayout(page, timeout = 15000) {
    const until = Date.now() + timeout;
    let last = -1, same = 0;
    while (Date.now() < until && same < 3) {
        const h = await page.evaluate(() => document.documentElement.scrollHeight);
        same = h === last ? same + 1 : 0;
        last = h;
        await page.waitForTimeout(200);
    }
    return same >= 3;
}

function treeHash(dir) {
    const h = createHash("sha256");
    const walk = d => readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).forEach(e => {
        const p = join(d, e.name);
        if (e.isDirectory()) walk(p); else { h.update(relative(dir, p)); h.update(readFileSync(p)); }
    });
    walk(dir);
    return h.digest("hex");
}
const git = cmd => { try { return execSync(cmd, { cwd: here, encoding: "utf8" }).trim(); } catch { return ""; } };

// A finished capture is a reference: never overwrite one by accident, and leave its files read-only (folders too, so a stray
// `rm -rf` stops). To replace one on purpose: --force.
const protect = (dir, writable) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name);
        if (e.isDirectory()) protect(p, writable); else chmodSync(p, writable ? 0o644 : 0o444);
    }
    chmodSync(dir, writable ? 0o755 : 0o555);
};
if (existsSync(join(outDir, "manifest.json"))) {
    if (args.force !== "true") { console.error(`${outDir} already holds a capture. Choose another --label, or add --force to replace it.`); process.exit(2); }
    protect(outDir, true);
}
mkdirSync(outDir, { recursive: true });
const browser = await engine.launch();

// What the browser is served must be what is in src/main/resources/static: the app copies those files when it starts (or ships them
// in a jar), so a restart that did not rebuild would photograph old files while the manifest claims the new source.
async function servedCheck() {
    if (replay || base.startsWith("file:") || args["skip-served-check"] === "true") return { checked: 0, skipped: true, mismatches: [] };
    const context = await browser.newContext({ httpCredentials: { username: "admin", password } });
    const files = [];
    const walk = d => readdirSync(d, { withFileTypes: true }).forEach(e => { const p = join(d, e.name); if (e.isDirectory()) walk(p); else files.push(p); });
    walk(staticDir);
    const mismatches = [];
    for (const file of files) {
        const url = base + "/" + relative(staticDir, file).split("\\").join("/");
        const res = await context.request.get(url).catch(() => null);
        const same = res && res.ok() && createHash("sha256").update(await res.body()).digest("hex") === createHash("sha256").update(readFileSync(file)).digest("hex");
        if (!same) mismatches.push(relative(staticDir, file) + (res ? ` (HTTP ${res.status()})` : " (no answer)"));
    }
    await context.close();
    return { checked: files.length, skipped: false, mismatches };
}
const served = await servedCheck();
if (served.mismatches.length) {
    console.error(`The running app serves ${served.mismatches.length} of ${served.checked} files differently from src/main/resources/static, for example:\n  ` +
        served.mismatches.slice(0, 8).join("\n  ") + "\nRestart the app so it picks up the current files (bootRun copies them at start; a jar or installed copy must be rebuilt), or add --skip-served-check.");
    await browser.close();
    process.exit(3);
}
console.log(served.skipped ? "Served-files check skipped." : `Served files match the source (${served.checked} files).`);
const manifest = {
    label, createdAt: new Date().toISOString(), base, today: today || null, engine: engine.name(), engineVersion: browser.version(), dpr,
    themes, viewports: viewports.map(v => v.name), views,
    staticTreeHash: treeHash(staticDir), gitHead: git("git rev-parse HEAD"), gitDirtyFiles: git("git status --porcelain").split("\n").filter(Boolean).length,
    firstScreen: {}, files: {}, consoleErrors: [], servedCheck: served, replay: replay ? { recordedAt: replay.recordedAt, answers: Object.keys(replay.entries).length } : null
};
let failures = 0;

for (const theme of themes) {
    for (const vp of viewports) {
        const context = await browser.newContext({
            viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: dpr, locale: "en-IN", timezoneId: "Asia/Kolkata",
            httpCredentials: { username: "admin", password }, colorScheme: theme === "dark" ? "dark" : "light"
        });
        await context.addInitScript(([t, freeze]) => {
            try { localStorage.setItem("theme", t); sessionStorage.setItem("screenUnlocked", "1"); } catch (e) { /* storage blocked */ }
            // Stills: no CSS animation or transition from the first moment (the final styles are what is photographed). Without this the same page
            // photographed twice at 768px differed in text anti-aliasing (a layer promoted by a finished animation); with it, four of four were identical.
            if (freeze) { const add = () => { if (!document.head) return false; const st = document.createElement("style"); st.textContent = "*,*::before,*::after{animation:none!important;transition:none!important}"; document.head.append(st); return true; };
                if (!add()) new MutationObserver((m, o) => { if (add()) o.disconnect(); }).observe(document, { childList: true, subtree: true }); }
        }, [theme, args["keep-motion"] !== "true"]);
        if (replay) await routeApp(context, replay);
        const page = await context.newPage();
        if (today) await page.clock.install({ time: new Date(`${today}T12:00:00+05:30`) });
        page.on("console", m => { if (m.type() === "error") manifest.consoleErrors.push({ theme, viewport: vp.name, text: m.text().slice(0, 160) }); });
        page.on("pageerror", e => manifest.consoleErrors.push({ theme, viewport: vp.name, text: String(e.message).slice(0, 160) }));

        const shot = async (name) => {
            const file = join(theme, vp.name, name + ".png");
            mkdirSync(join(outDir, theme, vp.name), { recursive: true });
            await page.evaluate(() => window.scrollTo(0, 0));
            // let every animation and transition finish on its own and give the compositor two frames: forcing them to their end while the picture is taken left
            // some text on a promoted layer (grey anti-aliasing instead of crisp), which made two captures of the same page differ at 768px
            await page.evaluate(async () => { await Promise.allSettled(document.getAnimations().map(a => a.finished)); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); });
            const buffer = await page.screenshot({ path: join(outDir, file), fullPage: true, animations: "disabled", caret: "hide" });
            manifest.files[file] = { sha256: createHash("sha256").update(buffer).digest("hex"), bytes: buffer.length };
            process.stdout.write(".");
        };

        try {
            // The page asks for the backup state without waiting for it (app.js), so the yellow bar can appear late: wait for that answer.
            const backupsAnswered = page.waitForResponse(r => r.url().endsWith("/api/backups") && r.request().method() === "GET", { timeout: 30000 }).catch(() => null);
            await page.goto(base + (args.path || "/"), { waitUntil: "load" });
            await page.waitForFunction(() => window.dashboardStarted === true, null, { timeout: 30000 });
            await backupsAnswered;
            // dashboardStarted only says the scripts loaded: wait until the Calendar is really on screen (an empty page was captured once).
            await page.waitForSelector(".ws-tab.active", { state: "visible", timeout: 30000 });
            await page.waitForSelector(".cal-cell", { state: "visible", timeout: 30000 });
            await page.waitForLoadState("networkidle").catch(() => {});
            await page.evaluate(() => document.fonts.ready);
            await page.waitForTimeout(SETTLE_MS);
            if (!await stableLayout(page)) console.error(`\nLayout kept changing (${theme} ${vp.name} first load)`);
            if (await page.evaluate(() => document.body.innerText.trim().length) < 200) { failures++; console.error(`\nPAGE LOOKS EMPTY (${theme} ${vp.name})`); }
            // R8: the first screen after load must be the Calendar.
            const first = await page.evaluate(() => document.querySelector(".ws-tab.active")?.dataset.view || null);
            manifest.firstScreen[`${theme}/${vp.name}`] = first;
            if (first !== "calendar") { failures++; console.error(`\nFIRST SCREEN IS NOT THE CALENDAR (${theme} ${vp.name}): ${first}`); }
            await shot("00-first-load");
            for (const [i, view] of views.entries()) {
                await page.evaluate(v => document.querySelector(`.ws-tab[data-view="${v}"], .menu-view[data-view="${v}"]`)?.click(), view);
                await page.waitForFunction(v => document.querySelector(`[data-view="${v}"]`)?.getAttribute("aria-pressed") === "true", view, { timeout: 10000 });
                await page.waitForTimeout(SETTLE_MS);
                if (!await stableLayout(page)) console.error(`\nLayout kept changing (${theme} ${vp.name} ${view})`);
                await shot(String(i + 1).padStart(2, "0") + "-" + view);
            }
        } catch (e) {
            failures++;
            console.error(`\nFAILED ${theme} ${vp.name}: ${String(e.message).split("\n")[0]}`);
        }
        await context.close();
    }
}
await browser.close();
writeFileSync(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
protect(outDir, false);
console.log(`\n${Object.keys(manifest.files).length} screenshots in ${outDir}; ${manifest.consoleErrors.length} console errors; ${failures} failures.`);
process.exit(failures ? 1 : 0);
