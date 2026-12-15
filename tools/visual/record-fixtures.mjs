// Records what the running dashboard's /api answers (GET only) while a person would use it, so the design prototypes can run the REAL
// pages with REAL data without a server. READS ONLY: it never sends a change. Run it on the DEMO database, never on real data:
//   scripts/financial-dashboard.sh demo      (one terminal)
//   FINANCE_PASSWORD='...' node record-fixtures.mjs --confirm-demo   (another)
// Writes fixtures/demo-api.json (git-ignored). The recording holds the demo data, so keep it on this computer.
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((p, a, i, all) => { if (a.startsWith("--")) p.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : "true"]); return p; }, []));
if (args["confirm-demo"] !== "true") { console.error("Add --confirm-demo to say the app is running on the DEMO database (scripts/financial-dashboard.sh demo). Real data must never be recorded."); process.exit(2); }
const password = process.env.FINANCE_PASSWORD;
if (!password) { console.error("Set FINANCE_PASSWORD in the environment."); process.exit(2); }
const base = (args.base || "http://localhost:8080").replace(/\/$/, "");
const out = resolve(here, args.out || "fixtures/demo-api.json");

// --http: no browser at all. Fetches the endpoints the first screen needs straight from the app (GET only). Used where a browser cannot reach localhost.
const FIRST_SCREEN = ["/api/auth/status", "/api/accounts", "/api/credit-cards", "/api/transactions", "/api/categories", "/api/emergency-fund", "/api/loans", "/api/ledger",
    "/api/net-worth?months=120", "/api/portfolios/MUTUAL_FUNDS", "/api/portfolios/SHARES", "/api/portfolios/MUTUAL_FUNDS/stats", "/api/portfolios/SHARES/stats", "/api/vehicles",
    "/api/notes/days", "/api/reminders", "/api/debts", "/api/jewellery", "/api/budgets", "/api/exchange-rates", "/api/recurring-deposits", "/api/splits", "/api/loans/write-offs", "/api/backups"];
if (args.http === "true") {
    const entries = {};
    const auth = "Basic " + Buffer.from("admin:" + password).toString("base64");
    for (const path of FIRST_SCREEN) {
        const res = await fetch(base + path, { headers: { Authorization: auth } });
        entries[`GET ${path}`] = { status: res.status, contentType: res.headers.get("content-type") || "application/json", body: await res.text() };
        if (res.status !== 200) console.error(`  ${path} answered ${res.status}`);
    }
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify({ recordedAt: new Date().toISOString(), base, note: "DEMO database only (first-screen endpoints, recorded without a browser)", entries }, null, 1));
    console.log(`${Object.keys(entries).length} API answers recorded in ${out}`);
    process.exit(0);
}
// --no-proxy-server: talk straight to localhost even where HTTP(S)_PROXY is set in the environment (the proxy would refuse it)
const browser = await chromium.launch({ args: ["--no-proxy-server"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-IN", timezoneId: "Asia/Kolkata", httpCredentials: { username: "admin", password } });
await context.addInitScript(() => { try { sessionStorage.setItem("screenUnlocked", "1"); localStorage.setItem("theme", "dark"); } catch (e) { /* blocked */ } });
const entries = {};
context.on("response", async res => {
    const req = res.request();
    const url = new URL(res.url());
    if (req.method() !== "GET" || !url.pathname.startsWith("/api/")) return;
    try { entries[`GET ${url.pathname}${url.search}`] = { status: res.status(), contentType: res.headers()["content-type"] || "application/json", body: await res.text() }; } catch (e) { /* a body that cannot be read is skipped */ }
});
const page = await context.newPage();
await page.clock.install({ time: new Date("2026-12-08T12:00:00+05:30") });   // the same "today" as the baselines
await page.goto(base + "/", { waitUntil: "load" });
await page.waitForFunction(() => window.dashboardStarted === true, null, { timeout: 30000 });
await page.waitForSelector(".cal-cell", { state: "visible", timeout: 30000 });
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(1500);
for (const view of ["transactions", "budgets", "insights", "stats", "accounts", "networth", "reminders", "notes", "categories", "calendar"]) {
    await page.evaluate(v => document.querySelector(`.ws-tab[data-view="${v}"], .menu-view[data-view="${v}"]`)?.click(), view);
    await page.waitForTimeout(1200);
}
await page.evaluate(() => { document.querySelector('.ws-tab[data-view="accounts"]')?.click(); });
await page.waitForTimeout(800);
await page.evaluate(() => { document.querySelector(".level-tile")?.click(); });
await page.waitForTimeout(1200);
await browser.close();
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ recordedAt: new Date().toISOString(), base, note: "DEMO database only", entries }, null, 1));
console.log(`${Object.keys(entries).length} API answers recorded in ${out}`);
