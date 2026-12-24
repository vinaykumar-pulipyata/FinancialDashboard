const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

/* The credit card wallet in Accounts > Liabilities: the sums of its summary, and the cards that open one panel at a time. */
const calc = () => createPage().load("panels/card-wallet-calc.js");

test("a card's use of its limit: percent, the word-state at 30 % and 70 %, what is available, and nothing with no limit", () => {
    const p = calc();
    assert.deepEqual(p.run(`cardUsage(2000, 10000)`), { used: 20, state: "low", available: 8000 });
    assert.equal(p.run(`cardUsage(3000, 10000).state`), "mid", "30 % is moderate");
    assert.equal(p.run(`cardUsage(6999, 10000).state`), "mid");
    assert.equal(p.run(`cardUsage(7000, 10000).state`), "high", "70 % is high");
    assert.equal(p.run(`cardUsage(12000, 10000).available`), 0, "over the limit: nothing available, never negative");
    assert.deepEqual(p.run(`cardUsage(500, 0)`), { used: null, state: "none", available: null });
    assert.deepEqual(p.run(`cardUsage(500, undefined)`), { used: null, state: "none", available: null });
});

test("a card keeps its tone from its id, and neighbouring ids differ", () => {
    const p = calc();
    assert.equal(p.run(`cardTone(7)`), p.run(`cardTone(7)`));
    assert.notEqual(p.run(`cardTone(7)`), p.run(`cardTone(8)`));
    assert.ok(p.run(`cardTone(123456)`) < 6);
});

test("what a card needs a look for: overdue first, then a bill due soon, then high use; nothing otherwise", () => {
    const p = calc();
    const look = (usage, bill) => p.run(`cardAttention(${JSON.stringify(usage)}, ${JSON.stringify(bill)})`);
    const high = { state: "high" }, low = { state: "low" };
    assert.deepEqual(look(high, { state: "overdue" }), { kind: "overdue", text: "Overdue" });
    assert.equal(look(high, { state: "soon", days: 2 }).text, "Due in 2 days", "a bill due soon comes before high use");
    assert.equal(look(low, { state: "soon", days: 0 }).text, "Due today");
    assert.equal(look(low, { state: "soon", days: 1 }).text, "Due tomorrow");
    assert.equal(look(high, { state: "due", days: 20 }).kind, "high");
    assert.equal(look(low, { state: "clear" }), null);
    assert.equal(look(low, null), null);
});

test("the summary: everything owed, the limit and available credit of the cards that have a limit, one utilization, and the bills coming up", () => {
    const p = calc();
    const cards = [{ id: 1, balanceInr: 5000 }, { id: 2, balanceInr: 15000 }, { id: 3, balanceInr: 1000 }];   // card 3 has no limit
    const limits = new Map([[1, 20000], [2, 20000]]);
    const bills = new Map([[1, { state: "soon", amount: 3000, dueDate: "2026-11-05", days: 2 }], [2, { state: "overdue", amount: 9000, dueDate: "2026-10-05", days: -26 }], [3, { state: "clear" }]]);
    const s = p.run(`walletSummary(${JSON.stringify({ cards, limits: "L", bills: "B" })})`.replace('"L"', `new Map(${JSON.stringify([...limits])})`).replace('"B"', `new Map(${JSON.stringify([...bills])})`));
    assert.equal(s.count, 3);
    assert.equal(s.outstanding, 21000, "every card's balance counts");
    assert.equal(s.limit, 40000);
    assert.equal(s.available, 20000, "15000 + 5000");
    assert.equal(s.used, 50, "(5000 + 15000) / 40000: a card with no limit does not lower it");
    assert.equal(s.state, "mid");
    assert.deepEqual(s.upcoming, { count: 2, amount: 12000, nextDate: "2026-10-05", overdue: 1 });
    assert.equal(s.attention, 2, "the overdue card and the one due soon");
});

test("no card has a limit: utilization is not worked out and nothing divides by zero; no cards at all is all zero", () => {
    const p = calc();
    const run = (cards, limits = []) => p.run(`walletSummary({ cards: ${JSON.stringify(cards)}, limits: new Map(${JSON.stringify(limits)}), bills: new Map() })`);
    const none = run([{ id: 1, balanceInr: 400 }]);
    assert.deepEqual([none.outstanding, none.limit, none.available, none.used, none.state], [400, 0, 0, null, "none"]);
    const empty = run([]);
    assert.deepEqual([empty.count, empty.outstanding, empty.used], [0, 0, null]);
});

test("a card in another currency counts at its rupee value, not its own amount", () => {
    const p = calc();
    const s = p.run(`walletSummary({ cards: [{ id: 1, balance: 100, balanceInr: 8300 }], limits: new Map([[1, 100000]]), bills: new Map() })`);
    assert.equal(s.outstanding, 8300);
    assert.equal(s.used, 8.3);
});

/* The cards and the panel */
function wallet() {
    const p = createPage().load("core/constants.js", "core/util.js", "core/state.js", "core/currency.js", "panels/card-cycles-calc.js", "panels/card-bill-calc.js", "panels/card-header.js",
        "panels/card-wallet-calc.js", "panels/liability-fold.js", "panels/card-colors.js", "panels/card-wallet.js");
    p.run(`transactions = [];
        creditLimits = new Map([[1, 100000], [2, 50000]]); cardStatementDays = new Map([[1, 15]]); cardDueDays = new Map([[1, 5]]);
        var cards = [{ id: 1, name: "Travel Card", balance: 25000, openingBalance: 0 }, { id: 2, name: "Daily Card", balance: 40000, openingBalance: 0 }, { id: 3, name: "No Limit Card", balance: 0, openingBalance: 0 }];
        var drawn = [];
        var detail = card => { drawn.push(card.id); return el("div", { className: "detail-" + card.id, textContent: "row of " + card.name }); };`);
    return p;
}
const cardButtons = n => n.find(x => String(x.className).startsWith("wc-card"));
const panelOf = n => n.find(x => x.className === "wc-detail")[0];

test("every card given is drawn as a button card with its own name, what is owed, the limit and the use of it", () => {
    const p = wallet();
    const node = p.raw("creditCardWallet(cards, detail)");
    const buttons = cardButtons(node);
    assert.equal(buttons.length, 3);
    assert.ok(buttons.every(b => b.getAttribute("aria-expanded") === "false"), "all closed to begin with");
    assert.equal(panelOf(node), undefined, "no panel until a card is chosen");
    assert.ok(buttons[0].allText.includes("Travel Card") && buttons[0].allText.includes("₹25,000") && buttons[0].allText.includes("₹75,000 available of ₹1,00,000"), buttons[0].allText);
    assert.ok(buttons[0].allText.includes("25.0%"), "the exact share of the limit used, in the ring");
    assert.equal(buttons[0].find(n => n.className === "wc-ring").length, 1, "a ring above the bar");
    assert.ok(!buttons[0].allText.includes("used ·"), "no separate line of words under the bar");
    assert.ok(buttons[0].allText.includes("Statement 15th · Due 5th"), "statement and due days when set");
    assert.ok(buttons[1].allText.includes("80.0%"));
    assert.ok(buttons[2].allText.includes("No credit limit set"), "nothing is made up for a card with no limit");
    assert.ok(node.allText.includes("3 cards") && node.allText.includes("Credit cards"));
});

test("the bar of a card is filled to its use of the limit (and is a block, or the width would be ignored)", () => {
    const p = wallet();
    const node = p.raw("creditCardWallet(cards, detail)");
    const fills = node.find(n => String(n.className).startsWith("usage-fill"));
    assert.ok(fills.map(f => f.style.width).includes("25%"), "Travel Card: 25 % of its limit");
    assert.ok(fills.map(f => f.style.width).includes("80%"));
    const css = require("node:fs").readFileSync(require("node:path").join(__dirname, "../../main/resources/static/css/card-wallet.css"), "utf8");
    assert.match(css, /\.wc-bar \.usage-fill \{ display: block; \}/);
});

test("the summary above the cards adds them up", () => {
    const p = wallet();
    const text = p.raw("creditCardWallet(cards, detail)").allText;
    assert.ok(text.includes("Total outstanding") && text.includes("₹65,000"), "25000 + 40000 + 0");
    assert.ok(text.includes("₹1,50,000"), "the total limit");
    assert.ok(text.includes("₹85,000"), "75000 + 10000 available");
    assert.ok(text.includes("43.3% of the total limit used"), "65000 / 150000");
});

test("choosing a card opens its panel; choosing another switches it; choosing the open one closes it", () => {
    const p = wallet();
    const node = p.raw("creditCardWallet(cards, detail)");
    const [a, b] = cardButtons(node);
    a.fire("click");
    assert.equal(panelOf(node).allText, "row of Travel Card");
    assert.equal(a.getAttribute("aria-expanded"), "true");
    assert.ok(a.className.includes("selected"));
    assert.equal(p.run("liabilityOpen(1)"), true, "the card's cycles open with it");
    b.fire("click");
    assert.equal(node.find(x => x.className === "wc-detail").length, 1, "one panel at a time");
    assert.equal(panelOf(node).allText, "row of Daily Card");
    assert.equal(a.getAttribute("aria-expanded"), "false");
    assert.equal(b.getAttribute("aria-expanded"), "true");
    assert.equal(p.run("liabilityOpen(1)"), false);
    assert.equal(p.run("liabilityOpen(2)"), true);
    b.fire("click");
    assert.equal(panelOf(node), undefined, "closed again");
    assert.equal(b.getAttribute("aria-expanded"), "false");
    assert.equal(p.run("liabilityOpen(2)"), false);
});

test("a redraw of Accounts keeps the open card open, and a card that is gone closes it; the cards are real buttons, so Enter and Space work", () => {
    const p = wallet();
    const first = p.raw("creditCardWallet(cards, detail)");
    cardButtons(first)[1].fire("click");
    const again = p.raw("creditCardWallet(cards, detail)");
    assert.equal(panelOf(again).allText, "row of Daily Card");
    assert.equal(cardButtons(again)[1].getAttribute("aria-expanded"), "true");
    const without = p.raw("creditCardWallet(cards.filter(c => c.id !== 2), detail)");
    assert.equal(panelOf(without), undefined);
    assert.ok(cardButtons(again).every(b => b.tag === "button" || b.type === "button"), "each card is a button");
});

/* Accounts > Liabilities: the cards together first, the loans after, an inactive card as the ordinary row it always was */
function level() {
    const p = createPage().load("core/constants.js", "core/util.js", "core/tilt.js", "core/expand.js", "core/state.js", "core/currency.js", "panels/transaction-tags.js", "core/split-calc.js", "panels/split-form.js", "panels/transaction-form.js",
        "panels/loan-calc.js", "panels/liability-fold.js", "panels/loan-block.js", "core/tab-indicator.js", "core/tooltip.js", "panels/card-cycles-calc.js", "panels/card-bill-calc.js", "panels/card-header.js", "panels/card-stats-calc.js", "panels/card-stats.js", "panels/card-cycles.js",
        "panels/card-wallet-calc.js", "panels/card-colors.js", "panels/card-wallet.js", "panels/level-trend-calc.js", "panels/level-spark.js", "panels/accounts.js");
    p.run(`function isPortfolioAccount() { return false; } function isJewelleryAccount() { return false; } function isRecurringDepositAccount() { return false; } function clientLog() {}
        function openEditAccount() {}  function showTransactionsFor() {}  function openLiabilityPayment() { return Promise.resolve(); } function openAddAccount() {}
        var LEVEL_GUIDE = { 6: { blurb: "Debts." } };  var compactRupees = n => String(n);
        function txnRowElement(t) { return el("div", { className: "txn-row" }); }
        function emergencyCard() { return el("div"); } function ledgerCard() { return el("div"); }
        var redraws = 0; function renderAccounts() { redraws++; }
        transactions = []; creditLimits = new Map([[1, 100000], [2, 50000], [9, 20000]]); debtEmis = new Map();
        var mk = (id, name, type, active = true) => ({ id, name, type, level: 6, parentId: null, active, ringFenced: false, openingBalance: 0, balance: 1000 * id });
        accounts = [mk(1, "Travel Card", "CREDIT_CARD"), mk(2, "Daily Card", "CREDIT_CARD"), mk(5, "Car loan", "DEBT"), mk(9, "Old Card", "CREDIT_CARD", false)];
        openLevel = 6;`);
    return p;
}

test("the active cards are one Credit Cards section above the loans; an inactive card stays an ordinary row under Deactivated", () => {
    const p = level();
    p.run(`renderLevelBody(accounts, new Map(accounts.map(a => [a.id, a])))`);
    const body = p.raw(`$("levelBody")`);
    const text = body.allText;
    assert.equal(body.find(n => n.className === "wc-section").length, 1);
    assert.equal(body.find(n => String(n.className).startsWith("wc-card")).length, 2, "the two active cards, not the inactive one");
    assert.ok(text.indexOf("Credit cards") < text.indexOf("Loans and other liabilities") && text.indexOf("Loans and other liabilities") < text.indexOf("Car loan"), "cards, then the loans heading, then the loan");
    assert.ok(text.indexOf("Car loan") < text.indexOf("Deactivated (1)") && text.indexOf("Deactivated (1)") < text.indexOf("Old Card"), "the inactive card is last, as a row");
    assert.equal(body.find(n => n.className === "icon-btn ledger-toggle").length, 2, "the loan and the inactive card keep their fold buttons; the active cards open from the wallet");
});

test("with no credit card the Liabilities level is exactly as before: no wallet, no extra heading", () => {
    const p = level();
    p.run(`accounts = accounts.filter(a => a.type !== "CREDIT_CARD"); renderLevelBody(accounts, new Map(accounts.map(a => [a.id, a])))`);
    const body = p.raw(`$("levelBody")`);
    assert.equal(body.find(n => n.className === "wc-section").length, 0);
    assert.ok(!body.allText.includes("Loans and other liabilities"));
    assert.ok(body.allText.includes("Car loan"));
});

test("opening a card from the wallet shows its own row and its statement cycles, with Pay and Edit from that row", () => {
    const p = level();
    p.run(`renderLevelBody(accounts, new Map(accounts.map(a => [a.id, a])))`);
    const body = p.raw(`$("levelBody")`);
    body.find(n => String(n.className).startsWith("wc-card"))[0].fire("click");
    const panel = body.find(n => n.className === "wc-detail")[0];
    assert.ok(!panel.allText.includes("Daily Card ") && !panel.allText.includes("withdrawal") && !panel.allText.includes("limit used"), "nothing the card above already says: no name, balance, limit or use");
    assert.equal(panel.find(n => n.className === "usage-bar").length + panel.find(n => String(n.className).startsWith("use-ring")).length, 0, "no second bar or ring");
    assert.ok(panel.find(n => String(n.className).includes("cc-faces")).length === 1, "Statement cycles and Monthly spending");
    assert.ok(panel.find(n => n.className === "icon-btn row-edit").length >= 1, "Edit and the transactions button");
    assert.ok(panel.find(n => String(n.className).includes("btn-small") || String(n.className).includes("pay")).length >= 1, "Pay");
});

test("a card colour is kept per card, the text on it is white or dark by contrast, and the card is painted with it", () => {
    const p = wallet();
    assert.equal(p.run(`cardColor(1)`), null, "none chosen: the theme's own tint");
    assert.equal(p.run(`cardInk("#1c1f26")`), "hsl(0 0% 100%)", "white on black");
    assert.equal(p.run(`cardInk("#aeb4bd")`), "hsl(220 25% 10%)", "dark on silver");
    p.run(`setCardColor(1, "#14305F"); setCardColor(2, "not a colour")`);
    assert.equal(p.run(`cardColor(1)`), "#14305f");
    assert.equal(p.run(`cardColor(2)`), null, "only #rrggbb is kept");
    const node = p.raw("creditCardWallet(cards, detail)");
    const first = node.find(n => String(n.className).startsWith("wc-card "))[0];
    assert.ok(first.className.includes("wc-custom"));
    const inputs = node.find(n => n.className === "wc-paint-input");
    assert.equal(inputs.length, 3, "every card has its own colour swatch");
    inputs[1].value = "#b3262e"; inputs[1].fire("input");
    assert.equal(p.run(`cardColor(2)`), "#b3262e", "a chosen colour is kept");
    assert.ok(node.find(n => String(n.className).startsWith("wc-card "))[1].className.includes("wc-custom"), "the card changes at once");
});
