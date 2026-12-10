const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

const page = () => createPage().load("panels/level-trend-calc.js");

test("the month ends run oldest first and end with today", () => {
    assert.deepEqual(page().run(`trendMonths("2026-12-08", 4)`), ["2026-09-30", "2026-10-31", "2026-11-30", "2026-12-08"]);
    assert.deepEqual(page().run(`trendMonths("2027-02-10", 3)`), ["2026-12-31", "2027-01-31", "2027-02-10"], "over a year end");
});

test("the line is worked back from today's total: the last point is the tile's total", () => {
    const p = page();
    p.run(`var bank = [{ id: 1, type: "BANK", balance: 1000, balanceInr: 1000 }];
           var tx = [{ date: "2026-12-05", amount: 300, fromAccountId: null, toAccountId: 1 },
                     { date: "2026-11-10", amount: 100, fromAccountId: 1, toAccountId: null, fee: 5 },
                     { date: "2026-10-02", amount: 50, fromAccountId: null, toAccountId: 1 }]`);
    const t = p.run(`levelTrend(bank, tx, "2026-12-08", 3)`);
    assert.equal(t.total, 1000);
    assert.deepEqual(t.points, [805, 700, 1000], "end of October 805, end of November 700 (the 105 went out in November), today 1,000");
    assert.equal(t.points[t.points.length - 1], 1000);
    assert.equal(t.change, 300, "this month the account took in 300");
    assert.equal(t.previous, 700);
    assert.ok(Math.abs(t.percent - 300 / 700 * 100) < 1e-9);
});

test("a loan goes the other way round: paying into it lowers what is owed", () => {
    const p = page();
    p.run(`var loan = [{ id: 7, type: "DEBT", balance: 60000, balanceInr: 60000 }];
           var tx = [{ date: "2026-12-03", amount: 15000, fromAccountId: 1, toAccountId: 7 }]`);
    const t = p.run(`levelTrend(loan, tx, "2026-12-08", 2)`);
    assert.deepEqual([t.previous, t.total, t.change], [75000, 60000, -15000], "owed 75,000 at the end of last month, 60,000 now");
});

test("a transfer between two accounts of the same level moves nothing; a foreign account uses today's rate; the toAmount is what arrives", () => {
    const p = page();
    p.run(`var two = [{ id: 1, type: "BANK", balance: 500, balanceInr: 500 }, { id: 2, type: "CASH", balance: 100, balanceInr: 100 }];
           var tx = [{ date: "2026-12-02", amount: 200, fromAccountId: 1, toAccountId: 2 }]`);
    assert.equal(p.run(`levelTrend(two, tx, "2026-12-08", 2).change`), 0);
    p.run(`var usd = [{ id: 3, type: "BANK", balance: 100, balanceInr: 8500 }];
           var fx = [{ date: "2026-12-02", amount: 10, fromAccountId: null, toAccountId: 3 }]`);
    assert.equal(p.run(`levelTrend(usd, fx, "2026-12-08", 2).change`), 850, "10 dollars at 85 a dollar");
    p.run(`var cross = [{ id: 1, type: "BANK", balance: 100, balanceInr: 100 }, { id: 3, type: "BANK", balance: 100, balanceInr: 8500 }];
           var move = [{ date: "2026-12-02", amount: 4000, toAmount: 47, fromAccountId: 1, toAccountId: 3 }]`);
    assert.equal(p.run(`levelTrend(cross, move, "2026-12-08", 2).change`), -4000 + 47 * 85, "rupees out, dollars in");
});

test("the sparkline fits its box, high values at the top, and a flat or short series is safe", () => {
    const p = page();
    assert.equal(p.run(`sparkPoints([1], 88, 26)`), "");
    assert.equal(p.run(`sparkPoints([5, 5, 5], 88, 26)`), "2.0,13.0 44.0,13.0 86.0,13.0");
    assert.equal(p.run(`sparkPoints([0, 10], 88, 26)`), "2.0,24.0 86.0,2.0");
});
