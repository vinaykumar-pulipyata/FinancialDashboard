/* Credit card cycles, under a card's row in the Accounts view (Liabilities level): shown when the card's name is opened, it shows one cycle at a
   time with ‹ › to page between them (‹ goes to the one before, › to the next; it opens on the cycle running now). A cycle shows its
   dates, what the bill was and whether it was paid, and its transactions, in pages like the Transactions list, with chips for All, Spent
   and Paid into the card. The rows are the ones of the Transactions list, so each shows the card's remaining balance after it. The sums are in card-cycles-calc.js.
   The Transactions list itself is not touched. */

import { cardDueDays, cardStatementDays, transactions } from "../core/state.js";
import { createTabIndicator } from "../core/tab-indicator.js";
import { el, isoDay, replay, rupees } from "../core/util.js";
import { cardCycles } from "./card-cycles-calc.js";
import { cardStatsFace } from "./card-stats.js";
import { compactRupees } from "./net-worth.js";
import { liabilityOpen } from "./liability-fold.js";
import { txnRowElement } from "./transactions.js";

const cyclePage = new Map();     // card id -> which cycle is on show, 0 = the newest (the one running)

const cycleDay = iso => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const dayBefore = iso => { const d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() - 1); return isoDay(d); };
const year = iso => iso.slice(0, 4);

/* "15 Sep – 14 Oct 2026" (the years are given when the cycle crosses a year end). */
function cycleLabel(cycle) {
    const last = dayBefore(cycle.end);
    return year(cycle.start) === year(last) ? `${cycleDay(cycle.start)} – ${cycleDay(last)} ${year(last)}`
        : `${cycleDay(cycle.start)} ${year(cycle.start)} – ${cycleDay(last)} ${year(last)}`;
}

/* What the line of a cycle says about its bill. */
function cycleStatus(cycle) {
    if (cycle.open) return { text: `Open · ${rupees(cycle.owed)} owed so far`, state: "open" };
    const { amount, paid, left, state } = cycle.bill;
    const due = cycle.dueDate ? cycleDay(cycle.dueDate) : "";
    switch (state) {
        case "none": return { text: "Nothing to pay", state };
        case "paid": return { text: `Paid ${rupees(amount)}`, state };
        case "part": return { text: `Part paid ${rupees(paid)} of ${rupees(amount)}` + (due ? ` · due ${due}` : ""), state };
        case "overdue": return { text: `Overdue ${rupees(left)}` + (due ? ` · was due ${due}` : ""), state };
        default: return { text: `Bill ${rupees(amount)}` + (due ? ` · due ${due}` : ""), state };
    }
}

const PAGE_SIZES = [10, 25, 50, 100];
let rowsPerPage = 10;            // shared by every card, as in the Transactions list
const rowsPage = new Map();      // "cardId:cycleStart" -> page on show (from 1)
const rowsShown = new Map();     // card id -> "ALL", "SPENT" or "PAID": which transactions of the cycle are listed

/* The cycle's transactions, newest first, the kind chosen with the chips, in pages like the Transactions list. */
function transactionsOf(card, cycle, redraw) {
    const shownKind = rowsShown.get(card.id) || "ALL";
    const chips = el("div", { className: "chips cc-chips" });
    for (const [value, label, count] of [["ALL", "All", cycle.purchases.length + cycle.payments.length],
        ["SPENT", "Spent", cycle.purchases.length], ["PAID", "Paid into the card", cycle.payments.length]]) {
        const chip = el("button", { className: "chip" + (shownKind === value ? " active" : ""), type: "button", textContent: `${label} (${count})` });
        chip.addEventListener("click", () => { rowsShown.set(card.id, value); rowsPage.set(`${card.id}:${cycle.start}`, 1); redraw(); });
        chips.append(chip);
    }
    const list = (shownKind === "SPENT" ? cycle.purchases : shownKind === "PAID" ? cycle.payments : [...cycle.purchases, ...cycle.payments])
        .sort((x, y) => y.date.localeCompare(x.date) || y.id - x.id);
    const part = el("div", { className: "cc-part" }, chips);
    if (list.length === 0) {
        part.append(el("div", { className: "cc-none", textContent: "Nothing in this cycle." }));
        return part;
    }
    const pages = Math.ceil(list.length / rowsPerPage);
    const key = `${card.id}:${cycle.start}`;
    const page = Math.min(Math.max(rowsPage.get(key) || 1, 1), pages);
    const start = (page - 1) * rowsPerPage;
    const shown = list.slice(start, start + rowsPerPage);
    part.append(el("div", { className: "txn-row head" },
        el("span", { textContent: "Date" }), el("span", { textContent: "Type" }), el("span", { textContent: "Category" }), el("span", { textContent: "Sub category" }),
        el("span", { textContent: "Note" }), el("span", { textContent: "Account" }), el("span", { className: "amt", textContent: "Amount" }), el("span")));
    shown.forEach(t => part.append(txnRowElement(t)));

    const prev = el("button", { className: "btn btn-secondary", type: "button", textContent: "‹ Previous", disabled: page <= 1 });
    const next = el("button", { className: "btn btn-secondary", type: "button", textContent: "Next ›", disabled: page >= pages });
    prev.addEventListener("click", () => { rowsPage.set(key, page - 1); redraw(); });
    next.addEventListener("click", () => { rowsPage.set(key, page + 1); redraw(); });
    const size = el("select", { className: "page-size", ariaLabel: "Rows per page" }, ...PAGE_SIZES.map(n => el("option", { value: n, textContent: `${n} per page`, selected: n === rowsPerPage })));
    size.addEventListener("change", () => { rowsPerPage = Number(size.value); rowsPage.set(key, 1); redraw(); });
    part.append(el("div", { className: "pager" },
        el("span", { textContent: `Showing ${start + 1}–${start + shown.length} of ${list.length}` }),
        el("div", { className: "pager-controls" }, size, prev, el("span", { textContent: `Page ${page} of ${pages}` }), next)));
    return part;
}

/* One chip per cycle, oldest at the left: its statement day, its bill (what is owed so far for the running one) and the state in words
   (Paid, Part, Due, Overdue, Open). The chosen cycle is marked and scrolled into view; clicking another shows it. */
const STRIP_CYCLES = 12;       // a year of statements at a time; ‹ › move to the year before or after
const stripWindow = new Map();  // card id -> which year of cycles the strip shows (0 = the newest), kept until reload

function cycleStrip(card, cycles, index, redraw) {
    const windows = Math.ceil(cycles.length / STRIP_CYCLES);
    const win = Math.min(stripWindow.get(card.id) ?? Math.floor(index / STRIP_CYCLES), windows - 1);
    const strip = el("div", { className: "cc-strip" });
    strip.setAttribute("role", "group");
    strip.setAttribute("aria-label", "Statement cycles");
    let chosen = null;
    for (let i = Math.min(cycles.length, (win + 1) * STRIP_CYCLES) - 1; i >= win * STRIP_CYCLES; i--) {
        const c = cycles[i], status = cycleStatus(c);
        const word = c.open ? "Open" : { paid: "Paid", part: "Part paid", due: "Due", overdue: "Overdue", none: "Nothing due" }[c.bill.state];
        const chip = el("button", { className: `cc-chip ${c.open ? "open" : c.bill.state}`, type: "button" },
            el("span", { className: "cc-chip-when", textContent: c.open ? "Now" : cycleDay(c.end) }),
            el("span", { className: "cc-chip-amt", textContent: compactRupees(c.open ? c.owed : c.bill.amount) }),
            el("span", { className: "cc-chip-state", textContent: word }));
        chip.setAttribute("aria-label", `${cycleLabel(c)}: ${status.text}`);
        chip.setAttribute("aria-pressed", String(i === index));
        chip.addEventListener("click", () => { cyclePage.set(card.id, i); redraw(); });
        if (i === index) chosen = chip;
        strip.append(chip);
    }
    if (chosen && typeof requestAnimationFrame === "function") requestAnimationFrame(() => { strip.scrollLeft = chosen.offsetLeft - (strip.clientWidth - chosen.offsetWidth) / 2; });
    if (windows < 2) return strip;
    const move = (label, text, to) => {
        const b = el("button", { className: "cc-strip-nav", type: "button", textContent: text });
        b.setAttribute("aria-label", label);
        b.disabled = to < 0 || to >= windows;
        b.addEventListener("click", () => { stripWindow.set(card.id, to); redraw(); });
        return b;
    };
    return el("div", { className: "cc-strip-row" }, move("Earlier year of statements", "‹", win + 1), strip, move("Later year of statements", "›", win - 1));
}

/* The cycle on show: ‹ dates › with the place in the list, its bill status and totals, then its transactions. */
function cycleBlock(card, cycles, index, redraw) {
    const cycle = cycles[index];
    const status = cycleStatus(cycle);
    const box = el("div", { className: "cc-cycle" + (cycle.open ? " current" : "") },
        cycleStrip(card, cycles, index, redraw),
        el("div", { className: "cc-pager" }, el("strong", { className: "cc-dates", textContent: cycleLabel(cycle) }),
            el("span", { className: "cc-status " + status.state, textContent: status.text })));
    box.append(el("div", { className: "cc-summary", textContent:
        `Carried in ${rupees(cycle.carriedIn)} · Spent ${rupees(cycle.spent)} · Paid ${rupees(cycle.paid)} · ` +
        (cycle.open ? `Owed so far ${rupees(cycle.owed)}` : `Statement ${rupees(cycle.owed)} on ${cycleDay(cycle.end)}`) +
        (cycle.dueDate && !cycle.open ? ` · due ${cycleDay(cycle.dueDate)}` : "") }));
    box.append(transactionsOf(card, cycle, redraw));
    return box;
}

const statsFace = new Set();   // card ids shown on Monthly spending instead of the statement cycles; kept until reload, so a redraw keeps the side

/* One credit card's block, shown under its row while its name is opened (liability-fold.js). Two views of the card, one at a time: the
   statement cycles and the monthly spending. The buttons above swap them in place (no redraw): the pill glides to the chosen button and
   the view that arrives fades in and settles up a few pixels (the CSS class cc-in); the other is hidden. null while the card is closed. */
export function cardCyclesBlock(card, redraw) {
    if (!liabilityOpen(card.id)) return null;
    const { grouped, cycles } = cardCycles({ card, statementDay: cardStatementDays.get(card.id), dueDay: cardDueDays.get(card.id), transactions, today: isoDay(new Date()) });
    const front = el("div", { className: "cc-view" });
    if (!grouped) front.append(el("div", { className: "cc-note", textContent: "No statement day is set for this card, so the cycles are calendar months. Set one with the Edit (pencil) button." }));
    const index = Math.min(Math.max(cyclePage.get(card.id) || 0, 0), cycles.length - 1);   // new transactions can change how many there are
    front.append(cycleBlock(card, cycles, index, redraw));
    const back = el("div", { className: "cc-view" }, cardStatsFace(card));

    const faces = el("div", { className: "chips cc-faces" });
    const buttons = [["cycles", "Statement cycles"], ["stats", "Monthly spending"]].map(([face, label]) => {
        const b = el("button", { className: "chip cc-face-btn", type: "button", textContent: label });
        b.dataset.face = face;
        return b;
    });
    faces.append(...buttons);
    const indicator = createTabIndicator(faces, ".cc-face-btn", "chip-indicator");
    const show = (stats, animate) => {
        front.classList.toggle("hidden", stats);
        back.classList.toggle("hidden", !stats);
        buttons.forEach(b => { const on = (b.dataset.face === "stats") === stats; b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on)); });
        if (indicator) indicator.move(animate);
        if (animate) replay(stats ? back : front, "cc-in");
    };
    buttons.forEach(b => b.addEventListener("click", () => {
        const stats = b.dataset.face === "stats";
        if (stats === statsFace.has(card.id)) return;
        stats ? statsFace.add(card.id) : statsFace.delete(card.id);
        show(stats, true);
    }));
    show(statsFace.has(card.id), false);
    return el("div", { className: "cc-block" }, faces, front, back);
}
