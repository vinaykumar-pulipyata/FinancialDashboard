// Phase G: pictures and measurements of the dialogs, toast and confirm question, from the recorded data.
// node dialog-shot.mjs [--label NAME] [--themes dark,light,color] [--sizes 1024x768,768x1024,1440x900]
// -> out/dialogs-<label>/<theme>/<size>/<name>.png, and a line per dialog saying whether it fits the window (no horizontal overflow, the buttons reachable).
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { loadFixtures, openApp } from "./lib/replay.mjs";
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const label = arg("label", "now"), fixtures = loadFixtures("fixtures/demo-api.json");
// the form asks for the categories of one kind; the recording only holds the whole list, so answer the filtered ones from it
const all = fixtures.entries["GET /api/categories"];
if (all) for (const kind of ["EXPENSE", "INCOME"]) fixtures.entries[`GET /api/categories?kind=${kind}`] = { ...all, body: JSON.stringify(JSON.parse(all.body).filter(c => c.kind === kind)) };
const sizes = arg("sizes", "1024x768,768x1024,1440x900").split(",").map(s => s.split("x").map(Number));
const browser = await chromium.launch();
let bad = 0;
for (const theme of arg("themes", "dark,light").split(",")) for (const [width, height] of sizes) {
    const { page, context } = await openApp(browser, { theme, viewport: { width, height }, today: "2026-12-08", fixtures });
    const dir = `out/dialogs-${label}/${theme}/${width}x${height}`; mkdirSync(dir, { recursive: true });
    const fit = async name => {
        const r = await page.evaluate(() => {
            const modal = [...document.querySelectorAll(".modal")].filter(m => m.checkVisibility()).pop();
            if (!modal) return null;
            const b = modal.getBoundingClientRect();
            const buttons = [...modal.querySelectorAll("button")].filter(x => x.checkVisibility());
            const last = buttons.map(x => x.getBoundingClientRect()).reduce((m, r) => Math.max(m, r.bottom), 0);
            const scroller = getComputedStyle(modal).overflowY;
            return { w: Math.round(b.width), h: Math.round(b.height), top: Math.round(b.top), bottom: Math.round(b.bottom), sideways: modal.scrollWidth - modal.clientWidth, scrolls: modal.scrollHeight > modal.clientHeight + 1, overflowY: scroller, buttonsBottom: Math.round(last), innerHeight };
        });
        if (!r) { console.log(`${theme} ${width}x${height} ${name}: no dialog`); bad++; return; }
        const ok = r.top >= 0 && r.bottom <= r.innerHeight + 1 && r.sideways <= 0 && (!r.scrolls || /auto|scroll/.test(r.overflowY));
        if (!ok) bad++;
        console.log(`${theme.padEnd(5)} ${width}x${height} ${name.padEnd(12)} ${r.w}x${r.h} at ${r.top}..${r.bottom} of ${r.innerHeight}${r.scrolls ? ", scrolls inside" : ""}${r.sideways > 0 ? `, SIDEWAYS ${r.sideways}px` : ""} ${ok ? "fits" : "DOES NOT FIT"}`);
    };
    const shot = async name => { await page.waitForTimeout(500); await page.screenshot({ path: `${dir}/${name}.png` }); };
    await page.evaluate(() => document.getElementById("calAdd")?.click());
    await shot("expense"); await fit("expense");
    await page.evaluate(() => document.querySelector('#txnKinds [data-kind="TRANSFER"], #txnKinds button:nth-child(3)')?.click());
    await shot("transfer"); await fit("transfer");
    await page.evaluate(() => { const b = document.querySelector("#txnSave, .modal .btn-primary"); b?.click(); });
    await shot("error");
    await page.keyboard.press("Escape"); await page.waitForTimeout(400);
    await page.evaluate(async () => { const { confirmDialog } = await import("/js/core/dialog.js"); window.__c = confirmDialog({ title: "Delete this transaction?", message: "It is removed from the lists and from every balance.", confirmLabel: "Delete", danger: true }); });
    await shot("confirm"); await fit("confirm");
    await page.keyboard.press("Escape"); await page.waitForTimeout(400);
    await page.evaluate(async () => { const { toast, toastError } = await import("/js/core/toast.js"); toast("Saved the transaction."); toastError("The amount is more than this account holds."); });
    await shot("toasts");
    // other dialogs, opened the way a person would (a view, then its button): each must fit the window and scroll inside itself when it is taller
    const byText = text => page.evaluate(t => { const b = [...document.querySelectorAll("button")].find(x => x.checkVisibility() && x.textContent.trim().startsWith(t)); if (b) b.click(); return !!b; }, text);
    const view = async v => { await page.evaluate(x => document.querySelector(`.ws-tab[data-view="${x}"], .menu-view[data-view="${x}"]`)?.click(), v); await page.waitForTimeout(1300); };
    const close = async () => { await page.keyboard.press("Escape"); await page.waitForTimeout(400); };
    const others = [
        ["budget", async () => { await view("budgets"); return byText("+ Budget"); }],
        ["account", async () => { await view("accounts"); await page.evaluate(() => document.querySelector(".level-tile")?.click()); await page.waitForTimeout(1300); return page.evaluate(() => { const b = document.querySelector(".level-add"); b?.click(); return !!b; }); }],
        ["note", async () => { await view("notes"); return byText("+ New note"); }],
        ["reminder", async () => { await view("reminders"); return byText("+ New reminder") || byText("+ Reminder") || byText("+ Add"); }],
    ];
    for (const [name, open] of others) {
        const opened = await open().catch(() => false);
        await page.waitForTimeout(600);
        if (opened) { await shot(name); await fit(name); await close(); } else console.log(`${theme.padEnd(5)} ${width}x${height} ${name.padEnd(12)} (could not open it from the recording)`);
        await close();
    }
    await context.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
