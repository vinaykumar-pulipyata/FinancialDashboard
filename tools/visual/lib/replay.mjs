// Runs the REAL dashboard in a browser without a server: the files come from src/main/resources/static and the /api answers come from
// a recording (record-fixtures.mjs). Nothing listens on a port and nothing in the application is touched.
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, resolve, dirname, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const STATIC_DIR = resolve(here, "../../../src/main/resources/static");
export const ORIGIN = "http://app.test";
export const MISSING = new Set();   // /api calls the page made that the recording does not hold
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".woff2": "font/woff2",
    ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png", ".ico": "image/x-icon" };

export function loadFixtures(path) {
    if (!existsSync(path)) throw new Error(`No recording at ${path}. Run record-fixtures.mjs first (see README).`);
    return JSON.parse(readFileSync(path, "utf8"));
}

/** Serves the application's static files and the recorded /api answers for http://app.test on a browser context. */
export async function routeApp(context, fixtures) {
    await context.route(ORIGIN + "/**", route => {
        const url = new URL(route.request().url());
        if (url.pathname.startsWith("/api/")) {
            const key = `${route.request().method()} ${url.pathname}${url.search}`;
            let hit = fixtures.entries[key];
            // The recording was made from a COPY of the demo database started with --reset-password (so no password was needed), which makes
            // /api/auth/status say passwordSet:false. The page would then ask for a first password and keep the dashboard hidden. In real use a
            // password is set and this tab has signed in (the login page; the screen is unlocked by the init script), so the replay says so, unless the recording itself says signedIn. The recording file itself is not changed.
            if (hit && url.pathname === "/api/auth/status") { try { const was = JSON.parse(hit.body); hit = { ...hit, body: JSON.stringify({ passwordSet: true, signedIn: true, ...was, ...("signedIn" in was ? {} : { passwordSet: true }) }) }; } catch (e) { /* leave as recorded */ } }
            if (hit) return route.fulfill({ status: hit.status, contentType: hit.contentType || "application/json", body: hit.body });
            if (route.request().method() !== "GET") return route.fulfill({ status: 204, body: "" });
            MISSING.add(key);
            return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "not recorded: " + key }) });
        }
        const rel = normalize(decodeURIComponent(url.pathname === "/" ? "/Dashboard.html" : url.pathname)).replace(/^(\.\.[/\\])+/, "");
        const file = join(STATIC_DIR, rel);
        if (!file.startsWith(STATIC_DIR) || !existsSync(file) || !statSync(file).isFile()) return route.fulfill({ status: 404, body: "not found" });
        return route.fulfill({ status: 200, contentType: MIME[extname(file)] || "application/octet-stream", body: readFileSync(file) });
    });
}

/** Opens the dashboard from disk plus the recording. inject = [{ css } | { js }] applied after the page is ready. */
export async function openApp(browser, { theme = "dark", viewport = { width: 1440, height: 900 }, today, fixtures, inject = [], dpr = 1, reducedMotion = "no-preference" }) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: dpr, locale: "en-IN", timezoneId: "Asia/Kolkata", colorScheme: theme === "dark" ? "dark" : "light", reducedMotion });
    await context.addInitScript(t => { try { localStorage.setItem("theme", t); sessionStorage.setItem("screenUnlocked", "1"); } catch (e) { /* blocked */ } }, theme);
    await routeApp(context, fixtures);
    const page = await context.newPage();
    if (today) await page.clock.install({ time: new Date(`${today}T12:00:00+05:30`) });
    await page.goto(ORIGIN + "/", { waitUntil: "load" });
    await page.waitForFunction(() => window.dashboardStarted === true, null, { timeout: 30000 });
    await page.waitForSelector(".ws-tab.active", { state: "visible", timeout: 30000 });
    await page.waitForSelector(".cal-cell", { state: "visible", timeout: 30000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1000);
    for (const item of inject) {
        if (item.css) await page.addStyleTag({ content: item.css });
        if (item.js) await page.evaluate(item.js);
    }
    if (inject.length) await page.waitForTimeout(500);
    return { page, context };
}
