// A stand-in for the first screen, used ONLY while the real data recording does not exist yet: the real HTML fragments and the real style
// sheets of the application, with the dynamic parts (Coming up panels, month figures, day cells) filled from the demo figures seen in the
// baseline screenshots. It is for iterating on the look; the final pictures come from the real app and its recorded data (prototype.mjs --source app).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { STATIC_DIR } from "../lib/replay.mjs";

const read = f => readFileSync(join(STATIC_DIR, f), "utf8");
const include = html => html.replace(/<div data-include="([^"]+)"><\/div>/g, (m, f) => include(read(f)));

const SCRIPT = `(() => {
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); Object.assign(n, props); kids.forEach(k => n.append(k)); return n; };
$("dashboardDate").textContent = "Financial position · December-2026";
$("dashboardContainer").classList.remove("hidden");
const bar = $("remindersBar"); bar.classList.remove("hidden");
const item = (cls, main, detail, when, check) => { const row = el("button", { className: "reminder-item" + (cls ? " " + cls : ""), type: "button" },
    el("span", { className: "ri-main", textContent: main }), el("span", { className: "ri-detail", textContent: detail }), el("span", { className: "ri-when", textContent: when }));
    return check ? el("div", { className: "reminder-line" }, el("input", { type: "checkbox", className: "reminder-check" }), row) : row; };
const panel = (key, title, items) => { const box = el("section", { className: "reminder-panel reminder-panel-" + key }, el("h3", { className: "reminder-head" }, title, el("span", { className: "reminder-count", textContent: String(items.length) }))); items.forEach(i => box.append(i)); return box; };
bar.append(
  panel("bills", "Bills", [item("", "📦 Mobile plan", "₹600 · due Fri, 11 Dec", "in 3 days"), item("", "💳 Travel Card", "₹15,474 on the 23 Nov statement · due Sun, 13 Dec", "in 5 days")]),
  panel("reminders", "Reminders", [item("late", "Collect the Form 16", "Sun, 29 Nov", "9 days late", 1), item("late", "Renew the broadband plan", "Sun, 6 Dec", "2 days late", 1), item("today", "Call the CA about the tax return", "Tue, 8 Dec", "today", 1),
    item("", "Pay the society maintenance", "Wed, 9 Dec", "tomorrow", 1), item("", "Renew the car insurance", "Fri, 11 Dec", "in 3 days", 1), item("", "Top up the FASTag", "Mon, 14 Dec", "in 6 days", 1)]),
  panel("recurring", "Recurring", [item("today", "🔁 Car loan EMI", "Tue, 8 Dec", "today", 1), item("today", "🔁 Review the week's spending", "Tue, 8 Dec", "today", 1), item("", "🔁 Pay the card bill", "Wed, 9 Dec", "tomorrow", 1),
    item("", "🔁 Pay the rent", "Thu, 10 Dec", "in 2 days", 1), item("", "🔁 Asha's birthday · 36 years", "Sat, 12 Dec", "in 4 days", 1), item("", "🔁 Plan the grocery list", "Sat, 12 Dec", "in 4 days", 1), item("", "🔁 Check the SIP dates", "Sun, 13 Dec", "in 5 days", 1)]),
  panel("budgets", "Budgets", [item("close", "🎯 All spending", "₹1,35,605 of ₹1,35,700", "100% used"), item("over", "🎯 Food", "₹30,048 of ₹25,500", "over by ₹4,548"), item("close", "🎯 Shopping", "₹54,849 of ₹61,400", "89% used"), item("close", "🎯 Food › Dining out", "₹20,458 of ₹23,500", "87% used")]));
$("calMonthLabel").textContent = "December 2026";
const totals = $("calTotals");
totals.append(el("div", { className: "cal-totals-row" }, el("strong", { className: "cal-totals-label", textContent: "December 2026" }),
  el("span", { className: "in" }, "In ", el("strong", { textContent: "₹1,71,788.27" })), el("span", { className: "out" }, "Out ", el("strong", { textContent: "₹1,35,605" })), el("span", {}, "Net ", el("strong", { textContent: "₹36,183.27" }))));
const grid = $("calGrid");
["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].forEach(d => grid.append(el("div", { className: "cal-dow", textContent: d })));
const D = { 1:{i:169613,o:3251,n:1,b:1}, 2:{o:37886,n:1}, 3:{o:57351,n:1}, 4:{o:6746,n:1}, 5:{o:5968,n:1,b:1}, 6:{o:7610,n:1,b:1,chip:"Renew the ..."}, 7:{o:4033,n:1}, 8:{i:2175.27,o:12760,n:1,b:1,today:1,chip:"Call the CA ..."},
  9:{b:1,chip:"Pay the soci..."}, 10:{b:1}, 11:{b:1,due:"Pay Mobile plan",chip:"Renew the c..."}, 12:{b:1}, 13:{b:1,due:"Travel Card bil..."}, 14:{b:1,chip:"Top up the F..."}, 15:{b:1}, 19:{b:1}, 22:{b:1}, 23:{due:"Travel Card st..."}, 26:{b:1}, 28:{b:1,chip:"Book the an..."}, 29:{b:1} };
const fmt = n => "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
grid.append(el("div", { className: "cal-cell blank" }));
for (let day = 1; day <= 31; day++) {
  const d = D[day] || {};
  const cell = el("button", { className: "cal-cell" + (d.today ? " today" : ""), type: "button" }, el("span", { className: "cal-num", textContent: String(day) }));
  if (d.n || d.b) { const m = el("span", { className: "cal-marks" }); if (d.n) m.append(el("span", { className: "cal-note", textContent: "📝" })); if (d.b) m.append(el("span", { className: "cal-remind", textContent: "🔔" })); cell.append(m); }
  if (d.i) cell.append(el("span", { className: "cal-amt income", textContent: "+" + fmt(d.i) }));
  if (d.o) cell.append(el("span", { className: "cal-amt expense", textContent: "−" + fmt(d.o) }));
  if (d.due) cell.append(el("span", { className: "cal-due", textContent: d.due }));
  if (d.chip) cell.append(el("span", { className: "cal-chip", textContent: d.chip }));
  grid.append(cell);
}
window.dashboardStarted = true;
})();`;

/** A complete HTML document for the first screen in a theme. */
export function mockDocument(theme) {
    const dash = read("Dashboard.html");
    const links = [...dash.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m => `<link rel="stylesheet" href="file://${STATIC_DIR}/${m[1]}">`).join("\n");
    let body = dash.slice(dash.indexOf("<body>") + 6, dash.lastIndexOf("</body>")).replace(/<script[\s\S]*?<\/script>/g, "");
    body = include(body);
    return `<!doctype html><html lang="en" data-theme="${theme}" data-sidebar="open"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${links}</head><body>${body}<script>${SCRIPT}</script></body></html>`;
}
