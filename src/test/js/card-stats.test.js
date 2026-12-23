const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

/* What was spent on a credit card in each calendar month: the sums behind the graph under the card's row. */
const calc = () => createPage().load("panels/card-stats-calc.js");
const card = { id: 1 };
const tx = [
    { id: 1, date: "2026-08-20", fromAccountId: 1, toAccountId: null, amount: 500 },
    { id: 2, date: "2026-08-31", fromAccountId: 1, toAccountId: null, amount: 300, fee: 5 },     // the fee counts
    { id: 3, date: "2026-10-02", fromAccountId: 1, toAccountId: null, amount: 100 },
    { id: 4, date: "2026-10-05", fromAccountId: 2, toAccountId: 1, amount: 800 },                // a payment into the card is not spending
    { id: 5, date: "2026-10-06", fromAccountId: 2, toAccountId: null, amount: 999 }];            // another account
const spend = (p, extra = {}) => p.run(`cardMonthlySpend(${JSON.stringify({ card, transactions: tx, today: "2026-10-31", ...extra })})`);

test("spending per calendar month, oldest first, from the month of the card's first transaction; empty months are 0", () => {
    assert.deepEqual(spend(calc()), [{ key: "2026-08", spent: 805 }, { key: "2026-09", spent: 0 }, { key: "2026-10", spent: 100 }]);
});

test("only the last `months` months are given, and a card with no transactions gives nothing", () => {
    assert.deepEqual(spend(calc(), { months: 2 }).map(p => p.key), ["2026-09", "2026-10"]);
    assert.deepEqual(spend(calc(), { transactions: [] }), []);
});

test("the year can be crossed", () => {
    const r = spend(calc(), { transactions: [{ id: 1, date: "2025-12-10", fromAccountId: 1, amount: 50 }], today: "2026-02-01", months: 12 });
    assert.deepEqual(r, [{ key: "2025-12", spent: 50 }, { key: "2026-01", spent: 0 }, { key: "2026-02", spent: 0 }]);
});

test("the summary: total, monthly average and the busiest month; null when nothing was spent", () => {
    const p = calc();
    assert.deepEqual(p.run(`cardSpendSummary([{key:"2026-08",spent:805},{key:"2026-09",spent:0},{key:"2026-10",spent:100}])`),
        { total: 905, average: 301.67, topKey: "2026-08", topSpent: 805, latestKey: "2026-10", latestSpent: 100, change: 100, changePct: null });
    assert.equal(p.run(`cardSpendSummary([{key:"2026-08",spent:0}])`), null);
    assert.equal(p.run(`cardSpendSummary([])`), null);
});

test("the latest month against the one before: the change, and its percentage when the month before was not 0", () => {
    const p = calc();
    const r = p.run(`cardSpendSummary([{key:"2026-09",spent:200},{key:"2026-10",spent:250}])`);
    assert.deepEqual([r.change, r.changePct], [50, 25]);
    const down = p.run(`cardSpendSummary([{key:"2026-09",spent:200},{key:"2026-10",spent:150}])`);
    assert.deepEqual([down.change, down.changePct], [-50, -25]);
    const one = p.run(`cardSpendSummary([{key:"2026-10",spent:150}])`);
    assert.deepEqual([one.change, one.changePct], [null, null], "a single month has nothing to compare with");
});
