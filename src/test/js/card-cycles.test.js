const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

/* A credit card's transactions grouped by statement cycle: the sums, and the fold under the card's row. */
function calc() {
    return createPage().load("panels/card-cycles-calc.js");
}
const card = { id: 1, openingBalance: 1000 };
const tx = [
    { id: 1, date: "2026-09-20", fromAccountId: 1, toAccountId: null, amount: 500 },               // cycle 15 Sep - 14 Oct
    { id: 2, date: "2026-10-02", fromAccountId: 1, toAccountId: null, amount: 300, fee: 5 },
    { id: 3, date: "2026-10-15", fromAccountId: 1, toAccountId: null, amount: 100 },               // ON the statement day: the next cycle
    { id: 4, date: "2026-10-20", fromAccountId: 2, toAccountId: 1, amount: 800 }];                 // a payment, after the statement
const cycles = (p, extra = {}) => p.run(`cardCycles(${JSON.stringify({ card, statementDay: 15, dueDay: 5, transactions: tx, today: "2026-10-31", ...extra })})`);

test("cycles run from one statement day up to, not including, the next; a transaction on the statement day belongs to the next one", () => {
    const r = cycles(calc());
    assert.equal(r.grouped, true);
    assert.deepEqual(r.cycles.map(c => [c.start, c.end, c.open]), [["2026-10-15", "2026-11-15", true], ["2026-09-15", "2026-10-15", false]]);
    const [open, closed] = r.cycles;
    assert.deepEqual(closed.purchases.map(t => t.id), [1, 2]);
    assert.deepEqual(open.purchases.map(t => t.id), [3], "the 15th is in the cycle that starts on it");
    assert.deepEqual(open.payments.map(t => t.id), [4]);
});

test("the sums: carried in, spent with fees, paid, and what was owed at the end (the statement for a closed cycle)", () => {
    const [open, closed] = cycles(calc()).cycles;
    assert.deepEqual([closed.carriedIn, closed.spent, closed.paid, closed.owed], [1000, 805, 0, 1805]);
    assert.deepEqual([open.carriedIn, open.spent, open.paid, open.owed], [1805, 100, 800, 1105], "the open cycle starts from the statement");
});

test("the bill of a closed cycle: due on the first due day after the statement, paid by payments from the statement day to that due day", () => {
    const [open, closed] = cycles(calc()).cycles;
    assert.equal(closed.dueDate, "2026-11-05");
    assert.deepEqual(closed.bill, { amount: 1805, paid: 800, left: 1005, state: "part" });
    assert.equal(open.bill, null, "the cycle running has no bill yet");
    const paid = cycles(calc(), { transactions: [...tx, { id: 5, date: "2026-11-01", fromAccountId: 2, toAccountId: 1, amount: 1005 }], today: "2026-11-02" }).cycles.find(c => c.start === "2026-09-15");
    assert.equal(paid.bill.state, "paid");
    const late = cycles(calc(), { today: "2026-11-06" }).cycles.find(c => c.start === "2026-09-15");
    assert.equal(late.bill.state, "overdue", "after the due day with something left");
    const none = cycles(calc(), { transactions: [], today: "2026-10-31" });
    assert.equal(none.cycles.length, 1, "a card with no transactions has just the open cycle");
});

test("a due day before the statement day falls in the next month; a short month uses its last day", () => {
    const p = calc();
    assert.equal(p.run(`dueDateAfter("2026-10-15", 5)`), "2026-11-05");
    assert.equal(p.run(`dueDateAfter("2026-10-15", 25)`), "2026-10-25");
    assert.equal(p.run(`cycleDate(2026, 1, 31)`), "2026-02-28");
    const feb = cycles(p, { statementDay: 31, today: "2026-03-05", transactions: [{ id: 1, date: "2026-02-10", fromAccountId: 1, toAccountId: null, amount: 10 }] });
    assert.deepEqual(feb.cycles.map(c => [c.start, c.end]), [["2026-02-28", "2026-03-31"], ["2026-01-31", "2026-02-28"]]);
});

test("with no statement day the cycles are calendar months, and the result says so", () => {
    const r = cycles(calc(), { statementDay: null, dueDay: null });
    assert.equal(r.grouped, false);
    assert.deepEqual(r.cycles.map(c => c.start), ["2026-10-01", "2026-09-01"]);
    assert.equal(r.cycles[1].dueDate, null);
    assert.equal(r.cycles[1].bill.state, "part", "no due day: every later payment counts, and nothing can be overdue");
});

/* The fold under the card's row */
function view() {
    const p = createPage().load("core/constants.js", "core/util.js", "core/tab-indicator.js", "core/tooltip.js", "core/state.js", "core/currency.js", "panels/card-cycles-calc.js", "panels/card-bill-calc.js", "panels/card-header.js", "panels/card-stats-calc.js", "panels/card-stats.js", "panels/liability-fold.js", "panels/card-cycles.js");
    p.run(`var redraws = 0; var redraw = () => { redraws++; };
        function txnRowElement(t) { return el("div", { className: "txn-row" }, "row " + t.id); }
        var today = isoDay(new Date());
        var svgEl = (tag, attrs, text) => el(tag, { className: attrs.class || "", textContent: text || "" });   // the graph's helpers are tested elsewhere
        var niceTicks = () => ({ ticks: [0, 100], min: 0, max: 100 }), compactRupees = n => String(n), monthShort = key => key.slice(5);
        cardStatementDays = new Map([[1, 15]]); cardDueDays = new Map([[1, 5]]);
        transactions = [{ id: 1, date: "2020-01-20", fromAccountId: 1, toAccountId: null, amount: 500 }];
        var card = { id: 1, name: "Travel Card", openingBalance: 0 };`);
    return p;
}

test("the fold is closed at first; opening it shows the cycle running now, with ‹ › to page back", () => {
    const p = view();
    assert.equal(p.raw("cardCyclesBlock(card, redraw)"), null, "nothing under a closed card");
    const toggle = p.raw("liabilityToggle(card, redraw)");
    assert.equal(toggle.getAttribute("aria-expanded"), "false");
    toggle.fire("click");
    assert.equal(p.run("redraws"), 1, "a click asks for the Accounts view to be drawn again");

    const open = p.raw("cardCyclesBlock(card, redraw)");
    assert.deepEqual(open.find(n => n.className.includes("cc-face-btn")).map(n => n.textContent), ["Statement cycles", "Monthly spending"], "the two faces of the card have a button each");
    const blocks = open.find(n => n.className.startsWith("cc-cycle"));
    assert.equal(blocks.length, 1, "one cycle at a time");
    assert.ok(blocks[0].className.includes("current"), "it opens on the one running");
    const chips = open.find(n => n.className.startsWith("cc-chip ") || n.className === "cc-chip");
    assert.ok(chips.length > 2, "one chip for every cycle");
    assert.equal(chips[chips.length - 1].getAttribute("aria-pressed"), "true", "the newest is the one on show, at the right");
    assert.equal(chips[0].getAttribute("aria-pressed"), "false");
    assert.equal(open.find(n => n.className === "cc-summary").length, 1);
});

test("a chip shows its cycle, the choice is kept across a redraw, and the newest chip brings the running cycle back", () => {
    const p = view();
    p.raw("liabilityToggle(card, redraw)").fire("click");
    const label = () => p.raw("cardCyclesBlock(card, redraw)").find(n => n.className === "cc-dates")[0].textContent;
    const chips = () => p.raw("cardCyclesBlock(card, redraw)").find(n => String(n.className).startsWith("cc-chip") && !String(n.className).startsWith("cc-chip-"));
    const newest = label();
    chips()[0].fire("click");                      // the oldest
    const oldest = label();
    assert.notEqual(oldest, newest);
    assert.equal(p.raw("cardCyclesBlock(card, redraw)").find(n => n.className.startsWith("cc-cycle"))[0].className.includes("current"), false);
    assert.equal(label(), oldest, "the page is kept across a redraw");
    const all = chips();
    all[all.length - 1].fire("click");
    assert.equal(label(), newest, "back on the running cycle");
});

/* A card with 25 purchases and 2 payments in the running cycle */
function busy() {
    const p = view();
    p.run(`transactions = [];
        for (let i = 1; i <= 25; i++) transactions.push({ id: i, date: today, fromAccountId: 1, toAccountId: null, amount: 10 });
        transactions.push({ id: 100, date: today, fromAccountId: 2, toAccountId: 1, amount: 50 }, { id: 101, date: today, fromAccountId: 2, toAccountId: 1, amount: 60 });`);
    p.raw("liabilityToggle(card, redraw)").fire("click");
    return p;
}
const open = p => p.raw("cardCyclesBlock(card, redraw)");
const rowsShown = p => open(p).find(n => n.className === "txn-row").length;
const pagerText = p => open(p).find(n => n.className === "pager")[0].allText;
const button = (p, text) => open(p).find(n => n.tag === "button" && n.textContent === text)[0];

test("the cycle's transactions are in pages like the Transactions list: 10 a page, Previous and Next, a size list, and where you are", () => {
    const p = busy();
    assert.equal(rowsShown(p), 10);
    assert.match(pagerText(p), /Showing 1–10 of 27/);
    assert.match(pagerText(p), /Page 1 of 3/);
    assert.equal(button(p, "‹ Previous").disabled, true);
    button(p, "Next ›").fire("click");
    assert.match(pagerText(p), /Showing 11–20 of 27/);
    assert.match(pagerText(p), /Page 2 of 3/, "the page is kept across the redraw");
    button(p, "Next ›").fire("click");
    assert.equal(rowsShown(p), 7, "the last page");
    assert.equal(button(p, "Next ›").disabled, true);
    button(p, "‹ Previous").fire("click");
    assert.match(pagerText(p), /Page 2 of 3/);
});

test("the page size can be changed (it goes back to page 1), and a short cycle has no second page", () => {
    const p = busy();
    button(p, "Next ›").fire("click");
    const size = open(p).find(n => n.className === "page-size")[0];
    size.value = "25"; size.fire("change");
    assert.match(pagerText(p), /Page 1 of 2/, "27 rows at 25 a page");
    assert.equal(rowsShown(p), 25);
});

test("chips narrow the cycle to what was spent or what was paid into the card, newest first, and back to page 1", () => {
    const p = busy();
    button(p, "Next ›").fire("click");
    assert.deepEqual(open(p).find(n => n.className === "chip" || n.className === "chip active").map(n => n.textContent), ["All (27)", "Spent (25)", "Paid into the card (2)"]);
    button(p, "Paid into the card (2)").fire("click");
    assert.equal(rowsShown(p), 2);
    assert.match(pagerText(p), /Showing 1–2 of 2/);
    const text = open(p).find(n => n.className === "txn-row").map(n => n.allText);
    assert.deepEqual(text, ["row 101", "row 100"], "newest first");
    button(p, "Spent (25)").fire("click");
    assert.match(pagerText(p), /Showing 1–10 of 25/);
});

test("a cycle with no transactions says so and has no pager", () => {
    const p = view();
    p.run(`transactions = []`);
    p.raw("liabilityToggle(card, redraw)").fire("click");
    const block = open(p);
    assert.match(block.allText, /Nothing in this cycle\./);
    assert.equal(block.find(n => n.className === "pager").length, 0);
});

test("cycle labels and statuses read plainly", () => {
    const p = view();
    const label = c => p.run(`cycleLabel(${JSON.stringify(c)})`);
    assert.match(label({ start: "2026-09-15", end: "2026-10-15" }), /^15 Sept? – 14 Oct 2026$/, "September is Sep or Sept depending on the browser's locale data");
    assert.match(label({ start: "2025-12-15", end: "2026-01-15" }), /2025 – 14 Jan 2026$/);
    const status = c => p.run(`cycleStatus(${JSON.stringify(c)})`);
    assert.equal(status({ open: true, owed: 1105 }).text, "Open · ₹1,105 owed so far");
    assert.equal(status({ open: false, dueDate: "2026-11-05", bill: { amount: 1805, paid: 0, left: 1805, state: "due" } }).text, "Bill ₹1,805 · due 5 Nov");
    assert.equal(status({ open: false, dueDate: "2026-11-05", bill: { amount: 1805, paid: 800, left: 1005, state: "part" } }).text, "Part paid ₹800 of ₹1,805 · due 5 Nov");
    assert.equal(status({ open: false, dueDate: "2026-11-05", bill: { amount: 1805, paid: 0, left: 1805, state: "overdue" } }).text, "Overdue ₹1,805 · was due 5 Nov");
    assert.equal(status({ open: false, dueDate: null, bill: { amount: 0, paid: 0, left: 0, state: "none" } }).text, "Nothing to pay");
});

test("two buttons swap the statement cycles and the monthly spending in place: no redraw, one view at a time, and a redraw keeps the side", () => {
    const p = view();
    p.run(`transactions = [{ id: 1, date: today.slice(0, 7) + "-01", fromAccountId: 1, toAccountId: null, amount: 500 }];`);
    p.raw("liabilityToggle(card, redraw)").fire("click");
    const draw = () => p.raw("cardCyclesBlock(card, redraw)");
    const views = block => block.find(n => n.className.startsWith("cc-view"));
    const first = draw();
    const [cycles, stats] = first.find(n => n.className.includes("cc-face-btn"));
    const [front, back] = views(first);
    assert.ok(cycles.className.includes("active") && cycles.getAttribute("aria-pressed") === "true", "it opens on the statement cycles");
    assert.ok(!front.className.includes("hidden") && back.className.includes("hidden"), "only the cycles are showing");
    const before = p.run("redraws");
    stats.fire("click");
    assert.equal(p.run("redraws"), before, "swapping does not redraw the Accounts view");
    assert.ok(front.className.includes("hidden") && !back.className.includes("hidden"), "now only the spending shows");
    assert.ok(back.className.includes("cc-in"), "the view that arrives is the one that animates");
    assert.equal(stats.getAttribute("aria-pressed"), "true");
    assert.equal(cycles.getAttribute("aria-pressed"), "false");
    assert.equal(first.find(n => n.className === "cs-graph").length, 1, "the spending view has the graph");
    assert.equal(first.find(n => n.className.startsWith("cs-col")).length, 1, "a focusable column for the month");

    const [, againBack] = views(draw());   // a redraw (a new transaction, a page change) is drawn on the same side
    assert.ok(!againBack.className.includes("hidden"));
    draw().find(n => n.className.includes("cc-face-btn"))[0].fire("click");
    assert.ok(views(draw())[1].className.includes("hidden"), "and back to the cycles");
});

/* The next bill line of a card's row */
test("the next bill is the oldest closed statement not settled, with its state by the days left; nothing owed says when the next statement comes", () => {
    const p = createPage().load("panels/card-bill-calc.js");
    const cyc = (end, state, left, due, open = false) => ({ end, open, dueDate: due, bill: open ? null : { state, left, amount: left } });
    const run = (cycles, today, grouped = true) => p.run(`nextBill(${JSON.stringify({ grouped, cycles, today })})`);
    assert.equal(run([], "2026-10-31", false), null, "no statement day, no bill line");
    const newest = cyc("2026-11-15", "", 0, null, true);
    assert.deepEqual(run([newest, cyc("2026-10-15", "paid", 0, "2026-11-05")], "2026-10-31"),
        { state: "clear", amount: 0, dueDate: null, days: null, statementDate: "2026-11-15" });
    assert.deepEqual(run([newest, cyc("2026-10-15", "due", 1805, "2026-11-05")], "2026-10-31"),
        { state: "due", amount: 1805, dueDate: "2026-11-05", days: 5, statementDate: "2026-10-15" });
    assert.equal(run([newest, cyc("2026-10-15", "due", 1805, "2026-11-05")], "2026-11-03").state, "soon", "3 days or less");
    const part = run([newest, cyc("2026-10-15", "part", 400, "2026-11-05")], "2026-10-20");
    assert.deepEqual([part.state, part.amount], ["due", 400], "a part paid bill asks for what is left");
    const both = run([newest, cyc("2026-10-15", "due", 900, "2026-11-05"), cyc("2026-09-15", "overdue", 300, "2026-10-05")], "2026-10-31");
    assert.deepEqual([both.state, both.amount], ["overdue", 300], "an older unpaid bill comes first");
});

test("the bill line words, and the ring of the limit used", () => {
    const p = createPage().load("core/util.js", "panels/card-header.js");
    const say = b => p.run(`billText(${JSON.stringify(b)})`);
    assert.match(say({ state: "due", amount: 1805, dueDate: "2026-11-05", days: 5 }), /^Next bill .*1,805.* · due in 5 days \(5 Nov\)$/);
    assert.match(say({ state: "soon", amount: 100, dueDate: "2026-11-05", days: 0 }), /due today/);
    assert.match(say({ state: "soon", amount: 100, dueDate: "2026-11-05", days: 1 }), /due tomorrow/);
    assert.match(say({ state: "overdue", amount: 300, dueDate: "2026-10-05", days: -26 }), /^Overdue .*300.* · was due 5 Oct$/);
    assert.match(say({ state: "clear", statementDate: "2026-11-15" }), /^No bill due · next statement 15 Nov$/);
    assert.match(say({ state: "due", amount: 50, dueDate: null, days: null }), /^Next bill .*50[^·]*$/, "no due day: no 'due' part");
    assert.equal(p.raw("usageRing(12, 'k1')").className.baseVal ?? p.raw("usageRing(12, 'k2')").getAttribute("class"), "use-ring low");
    assert.match(p.raw("usageRing(45, 'k3')").getAttribute("class"), /mid/);
    assert.match(p.raw("usageRing(95, 'k4')").getAttribute("class"), /high/);
});

test("the strip shows a year (12 cycles) at a time, and ‹ › move to the year before or after", () => {
    const p = view();
    p.raw("liabilityToggle(card, redraw)").fire("click");
    const block = () => p.raw("cardCyclesBlock(card, redraw)");
    const chips = () => block().find(n => String(n.className).startsWith("cc-chip") && !String(n.className).startsWith("cc-chip-"));
    const nav = label => block().find(n => n.tag === "button" && n.getAttribute("aria-label") === label)[0];
    assert.equal(chips().length, 12, "at most a year of chips");
    assert.equal(nav("Later year of statements").disabled, true, "already on the newest year");
    nav("Earlier year of statements").fire("click");
    assert.equal(chips().length, 12);
    assert.equal(chips().some(c => c.getAttribute("aria-pressed") === "true"), false, "the running cycle is in the newer year");
    assert.equal(nav("Later year of statements").disabled, false);
    nav("Later year of statements").fire("click");
    assert.equal(chips()[11].getAttribute("aria-pressed"), "true");
});
