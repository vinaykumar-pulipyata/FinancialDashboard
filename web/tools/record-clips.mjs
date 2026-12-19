// Records one short clip (MP4 and WebM, a few hundred KB each) per feature from the REAL dashboard (its own files, replayed from the demo-data fixtures), for the website.
// Usage (project root):  node web/tools/record-clips.mjs [scene ...]     e.g. node web/tools/record-clips.mjs themes calendar
// Needs: Playwright's browser (tools/visual) and an ffmpeg: set FFMPEG=/path/to/ffmpeg (default "ffmpeg").
// Only demo data is shown: nothing from a real database.
import { chromium } from "../../tools/visual/node_modules/playwright-core/index.mjs";
import { routeApp, loadFixtures, ORIGIN } from "../../tools/visual/lib/replay.mjs";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, "../assets/video"), TMP = resolve(here, ".tmp");
const FFMPEG = process.env.FFMPEG || "ffmpeg";
const W = 1440, H = 810, CLIP_W = 960, FPS = 15;
const fixtures = loadFixtures(resolve(here, "../../tools/visual/fixtures/demo-api.json"));
const sleep = ms => new Promise(r => setTimeout(r, ms));

const CURSOR_CSS = `#brCursor{position:fixed;left:0;top:0;z-index:99999;width:26px;height:26px;pointer-events:none;margin:-2px 0 0 -2px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.45))}`;

async function session(browser, { signedIn }) {
    const dir = resolve(TMP, "v" + Date.now()); mkdirSync(dir, { recursive: true });
    const context = await browser.newContext({ viewport: { width: W, height: H }, locale: "en-IN", colorScheme: "light", recordVideo: { dir, size: { width: W, height: H } } });
    const t0 = Date.now();
    await context.addInitScript(signed => { try { localStorage.setItem("theme", "light"); sessionStorage.clear(); if (signed) { sessionStorage.setItem("login", "Basic ZGVtbzpkZW1v"); sessionStorage.setItem("screenUnlocked", "1"); } } catch { /* blocked */ } }, signedIn);
    await routeApp(context, fixtures);
    await context.route(ORIGIN + "/api/categories?**", route => {   // the transaction form asks for the categories of one kind: answered from the recorded full list
        const kind = new URL(route.request().url()).searchParams.get("kind"), all = JSON.parse(fixtures.entries["GET /api/categories"].body);
        route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(kind ? all.filter(c => c.kind === kind) : all) });
    });
    await context.route(ORIGIN + "/api/auth/status", route => route.fulfill({ status: 200, contentType: "application/json",
        body: JSON.stringify({ passwordSet: true, username: "admin", signedIn: Boolean(route.request().headers()["authorization"]) }) }));
    const page = await context.newPage();
    await page.goto(ORIGIN + "/", { waitUntil: "load" });
    await page.waitForFunction(() => window.dashboardStarted === true);
    await page.evaluate(css => {
        const s = document.createElement("style"); s.textContent = css; document.head.append(s);
        const c = document.createElement("div"); c.id = "brCursor";
        c.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M3 2l17 8.5-7 2 -3 7.5z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
        document.body.append(c);
        document.addEventListener("pointermove", e => { c.style.left = e.clientX + "px"; c.style.top = e.clientY + "px"; }, true);
    }, CURSOR_CSS);
    await sleep(500);
    return { context, page, dir, trim: (Date.now() - t0) / 1000 };
}

function tools(page) {
    let cx = W / 2, cy = H + 30;
    const t = {
        sleep,
        async glide(x, y, ms = 800, arc = 20) {
            const steps = Math.max(8, Math.round(ms / 16)), x0 = cx, y0 = cy;
            for (let i = 1; i <= steps; i++) { const k = i / steps, e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
                await page.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e - Math.sin(k * Math.PI) * arc); await sleep(16); }
            cx = x; cy = y;
        },
        async centre(sel) { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; },
        async moveTo(sel, ms = 700, arc = 20) { const c = await t.centre(sel); await t.glide(c.x, c.y, ms, arc); return c; },
        async clickOn(sel, ms = 700) { const c = await t.moveTo(sel, ms); await page.mouse.click(c.x, c.y); return c; },
        async tab(view) { await t.clickOn(`.ws-tab[data-view="${view}"]`, 600); await sleep(1100); },
        async theme(id) {   // the side menu's Themes flyout: real pointer to the group, then to the item
            await t.moveTo("#menuGroupThemes", 500, 0); await sleep(300);
            if (!(await page.locator(id).isVisible())) { await page.locator("#menuGroupThemes").evaluate(e => e.click()); await sleep(300); }
            await t.moveTo(id, 400, 0).catch(() => {}); await page.locator(id).evaluate(e => e.click()); await sleep(100);
            await page.keyboard.press("Escape"); await t.glide(760, 330, 300, 0);
        },
    };
    return t;
}

const SCENES = {
    async login(page, t) {   // signed out: the login page, the tendrils reaching for the pointer, then in
        await t.glide(W / 2 + 330, 560, 500); await t.glide(W / 2 + 190, 470, 1200);
        const f = await t.centre("#loginPassword"); await t.glide(f.x + 60, f.y, 500); await page.mouse.click(f.x + 60, f.y);
        await page.keyboard.type("demo-password", { delay: 70 });
        const b = await t.centre("#loginSubmit"); await t.glide(b.x, b.y, 450); await page.mouse.click(b.x, b.y);
        await page.waitForSelector(".cal-cell", { state: "visible" }); await sleep(1200);
    },
    async themes(page, t) { await sleep(500); await t.theme("#theme-dark"); await sleep(1700); await t.theme("#theme-color"); await sleep(1700); await t.theme("#theme-light"); await sleep(1500); },
    async calendar(page, t) {
        await t.clickOn("#calModeExpense", 700); await sleep(1500); await t.clickOn("#calModeIncome", 600); await sleep(1500);
        await t.clickOn("#calModeCalendar", 600); await sleep(600);
        const d = await t.centre(".cal-cell:has(.cal-chip)"); await t.glide(d.x, d.y, 600); await page.mouse.click(d.x, d.y); await sleep(1500);
    },
    async accounts(page, t) {
        await t.tab("accounts");
        const a = await t.centre(".level-tile"); await t.glide(a.x + 120, a.y - 40, 700); await t.glide(a.x - 100, a.y + 50, 700); await sleep(300);
        await page.mouse.click(a.x - 100, a.y + 50); await sleep(2200);
        await t.clickOn("#levelBack, .level-back, .back-to-levels", 700).catch(() => {}); await sleep(1500);
    },
    async transactions(page, t) {
        await t.tab("transactions");
        const s = await t.centre("#txnSearch"); await t.glide(s.x, s.y, 600); await page.mouse.click(s.x, s.y);
        await page.keyboard.type("cab", { delay: 160 }); await sleep(2000);
        await page.fill("#txnSearch", ""); await page.keyboard.type("salary", { delay: 150 }); await sleep(2000);
    },
    async budgets(page, t) { await t.tab("budgets"); await t.glide(W / 2, 520, 900); await sleep(900); await t.glide(W / 2 - 200, 640, 900); await sleep(1800); },
    async stats(page, t) { await t.tab("stats"); await t.glide(W / 2 - 150, 520, 900); await sleep(2800); await t.glide(W / 2 + 200, 600, 700); await sleep(1500); },
    async networth(page, t) { await t.tab("networth"); await t.clickOn("#nwEye", 700); await sleep(1800); await t.glide(W / 2, 560, 900); await sleep(1500); },
    async review(page, t) { await t.tab("insights"); await t.glide(W / 2, 600, 900); await sleep(3500); },
    async portfolio(page, t) {   // Level 3: the Mutual Funds and Shares cards, scrolled through
        await t.tab("accounts");
        const tb = await page.locator(".level-tile").nth(2).boundingBox(), c = { x: tb.x + tb.width / 2, y: tb.y + tb.height / 2 }; await t.glide(c.x, c.y, 700); await sleep(300); await page.mouse.click(c.x, c.y); await sleep(1800);
        for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 330); await sleep(1100); }
    },
    async txnform(page, t) {   // the one form: Expense, Income, Transfer
        await t.clickOn("#calAdd", 800); await sleep(1400);
        await t.clickOn('#txnKinds [data-kind="INCOME"]', 600); await sleep(1200);
        await t.clickOn('#txnKinds [data-kind="TRANSFER"]', 500); await sleep(1400);
        await t.clickOn('#txnKinds [data-kind="EXPENSE"]', 500); await sleep(1200);
    },
    async venom(page, t) {   // the Save button's tendrils reach for the pointer
        await t.clickOn("#calAdd", 800); await sleep(1200);
        const b = await t.centre("#txnSave");
        await t.glide(b.x - 380, b.y - 150, 600); await t.glide(b.x - 150, b.y - 40, 1100); await sleep(500); await t.glide(b.x - 60, b.y - 8, 700); await sleep(1300);
        await t.glide(b.x - 330, b.y - 170, 800); await sleep(900);
    },
    async reminderview(page, t) {   // the Reminders view in the Organiser group
        await t.moveTo("#menuGroupOrganiser", 600, 0); await sleep(300);
        await page.locator("#menuReminders").evaluate(e => e.click()); await sleep(1800);
        await t.glide(W / 2, 520, 800); await page.mouse.wheel(0, 300); await sleep(1500); await page.mouse.wheel(0, -300); await sleep(1200);
    },
    async dataexport(page, t) {   // Data menu: Export to Excel asks for the password again, then Backups
        await t.moveTo("#menuGroupData", 600, 0); await sleep(350);
        await page.locator("#exportButton").evaluate(e => e.click()); await sleep(2200); await page.keyboard.press("Escape"); await sleep(600);
        await t.moveTo("#menuGroupData", 500, 0); await sleep(350);
        await page.locator("#backupButton").evaluate(e => e.click()); await sleep(2600);
    },
    async hold(page, t) {   // hold-to-delete: the bin fills, then the reminder goes
        const d = await t.centre(".cal-cell:has(.cal-remind)"); await t.glide(d.x, d.y, 600); await page.mouse.click(d.x, d.y); await sleep(800);
        const bin = page.locator(".reminder-delete").first(); await bin.scrollIntoViewIfNeeded();
        const b = await bin.boundingBox(); await t.glide(b.x + b.width / 2, b.y + b.height / 2, 600);
        await page.route("**/api/reminders/*", r => r.request().method() === "DELETE" ? r.fulfill({ status: 204 }) : r.fallback());
        await page.mouse.down(); await sleep(2100); await t.glide(b.x - 260, b.y - 120, 400, 0); await page.mouse.up(); await sleep(1200);   // let go away from the button: a release on it would be a plain click
    },
};
// (Scenes that save something, such as ticking a reminder or opening Notes, are left out: the replayed demo data is read-only and has no notes.)
const SIGNED_OUT = new Set(["login"]);
const NO_SCROLL = new Set(["login", "themes"]);   // the others start with the view card (under the tabs) at the top of the window

function toClip(webm, trim, name) {
    const vf = `fps=${FPS},scale=${CLIP_W}:-2:flags=lanczos`, src = ["-v", "error", "-y", "-ss", String(trim), "-i", webm, "-an", "-vf", vf];
    execFileSync(FFMPEG, [...src, "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", resolve(OUT, name + ".mp4")]);
    execFileSync(FFMPEG, [...src, "-c:v", "libvpx-vp9", "-crf", "36", "-b:v", "0", "-row-mt", "1", "-pix_fmt", "yuv420p", resolve(OUT, name + ".webm")]);
}

const wanted = process.argv.slice(2).filter(n => SCENES[n]);
const names = wanted.length ? wanted : Object.keys(SCENES);
rmSync(TMP, { recursive: true, force: true }); mkdirSync(TMP, { recursive: true }); mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
for (const name of names) {
    process.stdout.write(`${name} ... `);
    const s = await session(browser, { signedIn: !SIGNED_OUT.has(name) });
    try {
        if (!NO_SCROLL.has(name)) await s.page.evaluate(() => { document.querySelector(".ws-tab").scrollIntoView({ block: "start", behavior: "instant" }); window.scrollBy(0, -14); });
        await SCENES[name](s.page, tools(s.page));
    } catch (e) { console.log("FAILED:", e.message.split("\n")[0]); }
    await s.context.close();
    const webm = resolve(s.dir, readdirSync(s.dir).find(f => f.endsWith(".webm")));
    toClip(webm, s.trim, name);
    console.log("ok");
}
await browser.close(); rmSync(TMP, { recursive: true, force: true });
