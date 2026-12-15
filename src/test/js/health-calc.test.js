const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

function page() {
    return createPage().load("core/constants.js", "core/util.js", "core/state.js", "core/currency.js", "panels/insights-calc.js", "panels/budget-calc.js", "panels/loan-calc.js", "panels/health-calc.js");
}

test("the Emergency Fund ring: not set up, then months of cover against the target", () => {
    const p = page();
    assert.equal(p.run(`emergencyHealth({ configured: false }).state`), "none");
    const f = (progress, runway) => `emergencyHealth({ configured: true, targetMode: "MONTHS", targetMonths: 6, progressPercent: ${progress}, runwayMonths: ${runway} })`;
    const half = p.run(f(50, 3));
    assert.deepEqual([half.state, half.ratio, half.value, half.sub], ["ok", 0.5, "3.0 months", "of 6 months target · 50%"]);
    assert.equal(p.run(f(20, 1.2)).state, "low");
    const full = p.run(f(140, 8.4));
    assert.deepEqual([full.state, full.ratio], ["good", 1], "over the target is a full ring, not more");
    const byAmount = p.run(`emergencyHealth({ configured: true, targetMode: "AMOUNT", target: 540000, monthlyEssentialExpenses: 90000, progressPercent: 30, runwayMonths: 1.8 })`);
    assert.equal(byAmount.sub, "of 6 months target · 30%", "a fixed-amount target is worked out in months");
});

test("the Budgets ring counts this month's budgets that are on track", () => {
    const p = page();
    p.run(`var cats = [{ id: 1, name: "Food", kind: "EXPENSE", parentId: null }, { id: 2, name: "Fuel", kind: "EXPENSE", parentId: null }];
           var tx = n => ({ id: n, date: "2026-10-05", kind: "EXPENSE", amount: 100, fromAccountId: 1, categoryId: n });`);
    assert.equal(p.run(`budgetHealth([], [], cats, "2026-10-12").state`), "none");
    const mixed = p.run(`budgetHealth([{ categoryId: 1, amount: 1000 }, { categoryId: 2, amount: 120 }], [tx(1), tx(2)], cats, "2026-10-12")`);
    assert.deepEqual([mixed.value, mixed.state, mixed.sub], ["1 of 2", "ok", "1 close to its limit"]);
    const over = p.run(`budgetHealth([{ categoryId: 1, amount: 1000 }, { categoryId: 2, amount: 50 }], [tx(1), tx(2)], cats, "2026-10-12")`);
    assert.deepEqual([over.state, over.sub], ["low", "1 over its limit this month"]);
    const fine = p.run(`budgetHealth([{ categoryId: 1, amount: 1000 }], [tx(1)], cats, "2026-10-12")`);
    assert.deepEqual([fine.state, fine.ratio, fine.sub], ["good", 1, "on track this month"]);
});

test("the Debt ring: how much of the loans is paid back, and a calm message when there is none", () => {
    const p = page();
    assert.equal(p.run(`debtHealth([{ id: 1, type: "BANK", active: true }], [], new Map()).state`), "none");
    const loan = `{ id: 7, type: "DEBT", active: true, openingBalance: 100000, balance: 60000 }`;
    const paid = p.run(`debtHealth([${loan}], [{ fromAccountId: 1, toAccountId: 7, amount: 40000 }], new Map())`);
    assert.deepEqual([paid.value, paid.ratio, paid.state, paid.sub], ["40%", 0.4, "ok", "1 loan still open"]);
    const done = p.run(`debtHealth([{ id: 7, type: "DEBT", active: true, openingBalance: 100000, balance: 0 }], [{ fromAccountId: 1, toAccountId: 7, amount: 100000 }], new Map())`);
    assert.deepEqual([done.value, done.state, done.sub], ["100%", "good", "all paid back"]);
});

test("no figure of the three carries an amount, so the eye that hides the figures does not touch them", () => {
    const p = page();
    const all = p.run(`[emergencyHealth({ configured: true, targetMode: "MONTHS", targetMonths: 6, progressPercent: 50, runwayMonths: 3 }),
        budgetHealth([{ categoryId: 1, amount: 1000 }], [], [{ id: 1, name: "Food", kind: "EXPENSE", parentId: null }], "2026-10-12"),
        debtHealth([{ id: 7, type: "DEBT", active: true, openingBalance: 100000, balance: 60000 }], [], new Map())]`);
    for (const h of all) assert.ok(!/₹|\d,\d{3}/.test(`${h.value} ${h.sub}`), `${h.key}: ${h.value} / ${h.sub}`);
});
